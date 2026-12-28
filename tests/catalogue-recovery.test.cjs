// Offline regression checks: mock DOM and Supabase; no network or database writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function makeElement() {
  return {
    children: [], textContent: '', innerHTML: '', hidden: true, style: {},
    classList: {add(){},remove(){},toggle(){},contains(){return false;}},
    append(...children){this.children.push(...children);},
    replaceChildren(...children){this.children = children; this.innerHTML = '';},
    addEventListener(){},setAttribute(){},querySelector(){return null;}
  };
}

function runtime({sdk=true, config=true, category='', rows=[], error=null, admin=false, authThrows=false}={}) {
  const grid = makeElement(), label = makeElement(), note = makeElement();
  const login = makeElement(), dashboard = makeElement(), adminMessage = makeElement();
  const elements = new Map([['product-grid',grid],['login-panel',login],['dashboard-content',dashboard],['admin-message',adminMessage]]);
  const calls=[], logs=[];
  const query = {
    select(...a){calls.push(['select',...a]);return this;},
    eq(...a){calls.push(['eq',...a]);return this;},
    order(...a){calls.push(['order',...a]);return this;},
    then(resolve,reject){return Promise.resolve({data:rows,error}).then(resolve,reject);}
  };
  const window = {};
  if(config) {
    window.HEY_SONNEBLOM_SUPABASE_URL='https://example.invalid';
    window.HEY_SONNEBLOM_SUPABASE_KEY='test-key';
  }
  if(sdk) window.supabase={createClient(){return {from(name){calls.push(['from',name]);return query;}}}};
  const document = {
    getElementById(id){return elements.get(id)||null;},
    querySelector(s){return s==='.demo-label'?label:s==='.preview-note'?note:null;},
    addEventListener(){},createElement:makeElement,
    body:{dataset:{category},classList:{contains(s){return admin&&s==='admin-page';}},style:{}}
  };
  const ctx=vm.createContext({window,document,console:{error:(...v)=>logs.push(v.join(' ')),log(){}},localStorage:{getItem(){return null;},setItem(){}},setTimeout,clearTimeout});
  vm.runInContext(source,ctx);
  if(authThrows) vm.runInContext("initCustomerAuth = () => { throw new Error('account unavailable'); };",ctx);
  return {ctx,grid,label,note,login,dashboard,adminMessage,calls,logs};
}

(async()=>{
  const unavailable=runtime({sdk:false});
  await vm.runInContext('main()',unavailable.ctx);
  assert.match(unavailable.label.textContent,/HS-SDK/);
  assert.equal(unavailable.calls.length,0);

  const config=runtime({config:false});
  await vm.runInContext('main()',config.ctx);
  assert.match(config.label.textContent,/HS-CONFIG/);

  const failure=runtime({error:{code:'42501',message:'permission denied'}});
  await vm.runInContext('initSupabase();loadPublicProducts()',failure.ctx);
  assert.match(failure.label.textContent,/HS-CATALOGUE/);
  assert.match(failure.logs.join(' '),/"code":"42501"/);
  assert.match(failure.grid.children[0].textContent,/could not load/);

  const empty=runtime({category:'tops-and-shirts'});
  await vm.runInContext('initSupabase();loadPublicProducts()',empty.ctx);
  assert.equal(empty.label.textContent,'0 available items');
  assert.ok(empty.calls.some(c=>c[0]==='eq'&&c[1]==='categories.slug'&&c[2]==='tops-and-shirts'));
  assert.ok(empty.calls.some(c=>c[0]==='eq'&&c[1]==='status'&&c[2]==='available'));

  const success=runtime({rows:[{id:'fixture',name:'Test top',product_ref:'HS-TEST',price:20,featured:false,product_images:[{image_url:'https://example.invalid/second.jpg',display_order:1},{image_url:'https://example.invalid/first.jpg',display_order:0}]}]});
  await vm.runInContext('initSupabase();loadPublicProducts()',success.ctx);
  assert.equal(success.label.textContent,'1 available item');
  assert.equal(success.grid.children[0].children[0].children[0].src,'https://example.invalid/first.jpg');

  const admin=runtime({sdk:false,admin:true});
  await vm.runInContext('main()',admin.ctx);
  assert.equal(admin.login.hidden,false);
  assert.equal(admin.dashboard.hidden,true);
  assert.match(admin.adminMessage.textContent,/HS-SDK/);

  const auth=runtime({authThrows:true});
  await vm.runInContext('main()',auth.ctx);
  // initShop schedules the async catalogue query; let it settle.
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(auth.label.textContent,'0 available items');
  assert.match(auth.logs.join(' '),/customer-auth-init/);

  const redaction=runtime();
  vm.runInContext("logShopIssue('test', { code: 'X', message: 'sb_secret_fake eyJfake.fake.fake' })",redaction.ctx);
  assert.ok(!redaction.logs.join(' ').includes('sb_secret_fake'));
  assert.ok(!redaction.logs.join(' ').includes('eyJfake'));
  console.log('PASS: 8 offline catalogue recovery scenarios.');
})().catch(error=>{ console.error(error); process.exitCode=1; });
