/* RetailDesk V2 — frontend. Demo credentials: admin / admin123 */
const $=id=>document.getElementById(id), money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(n)||0);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=prefix=>prefix+'-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,5).toUpperCase();
const todayInput=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dateToIso=v=>new Date(`${v||todayInput()}T12:00:00`).toISOString();
const dateText=v=>v?new Date(v).toLocaleDateString('en-IN'):'—';
const KEY='retaildesk_v2_data', APIKEY='retaildesk_v2_api';
let db={products:[],sales:[],purchases:[],customers:[],suppliers:[],expenses:[],users:[],payments:[],stockAdjustments:[],salesReturns:[],purchaseReturns:[],settings:{shopName:'My Retail Shop',phone:'',address:'',footer:'Thank you for shopping with us'}};
let apiUrl=localStorage.getItem(APIKEY)||'', cart=[], currentUser=null, entityType='', editingId=null, toastTimer;
function toast(msg){let t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2800)}
function seed(){db={products:[
{id:'P-001',name:'Everyday Notebook',sku:'ST-001',category:'Stationery',price:65,cost:38,stock:42,reorder:10},
{id:'P-002',name:'Ball Pen Blue',sku:'ST-002',category:'Stationery',price:12,cost:6,stock:120,reorder:25},
{id:'P-003',name:'Cotton Shopping Bag',sku:'BG-001',category:'Accessories',price:90,cost:48,stock:7,reorder:10},
{id:'P-004',name:'Water Bottle 1L',sku:'HB-001',category:'Household',price:180,cost:110,stock:24,reorder:8},
{id:'P-005',name:'LED Bulb 9W',sku:'EL-001',category:'Electrical',price:95,cost:57,stock:4,reorder:10}],
sales:[],purchases:[],payments:[],stockAdjustments:[],salesReturns:[],purchaseReturns:[],customers:[{id:'C-WALKIN',name:'Walk-in Customer',phone:'',email:'',address:''}],suppliers:[],expenses:[],users:[{id:'U-ADMIN',name:'Store Admin',username:'admin',password:'admin123',role:'Admin',active:true}],settings:{shopName:'My Retail Shop',phone:'',address:'',footer:'Thank you for shopping with us'}};localSave()}
function localLoad(){try{let x=JSON.parse(localStorage.getItem(KEY)||'null');if(x){db={...db,...x,settings:{...db.settings,...x.settings}};['payments','stockAdjustments','salesReturns','purchaseReturns'].forEach(k=>{if(!Array.isArray(db[k]))db[k]=[]})}else seed()}catch{seed()}if(!db.users?.length)db.users=[{id:'U-ADMIN',name:'Store Admin',username:'admin',password:'admin123',role:'Admin',active:true}];if(!db.customers?.some(c=>c.id==='C-WALKIN'))db.customers.unshift({id:'C-WALKIN',name:'Walk-in Customer',phone:'',email:'',address:''})}
function localSave(){localStorage.setItem(KEY,JSON.stringify(db))}
function jsonp(params){
  return new Promise((resolve,reject)=>{
    if(!apiUrl) return reject(Error('Google Sheets URL is not configured on this device'));
    let cb='rdcb_'+Math.random().toString(36).slice(2),script=document.createElement('script');
    let timer=setTimeout(()=>{clean();reject(Error('Google Sheets timed out. Check the /exec URL and deployment access.'))},20000);
    function clean(){clearTimeout(timer);try{delete window[cb]}catch{}script.remove()}
    window[cb]=data=>{clean();data?.ok?resolve(data):reject(Error(data?.error||'Google Sheets request failed'))};
    script.onerror=()=>{clean();reject(Error('Could not contact Google Sheets. Check internet access and Apps Script deployment.'))};
    const url=apiUrl+(apiUrl.includes('?')?'&':'?')+new URLSearchParams({...params,callback:cb,ts:Date.now()});
    if(url.length>1800){clean();reject(Error('Database request is too large for the current GET/JSONP connection. Export a backup and use a POST-capable backend for larger data.'));return}
    script.src=url;document.body.appendChild(script);
  });
}
async function loadRemote(){
  const response=await jsonp({action:'all'});
  if(!response.data||typeof response.data!=='object') throw Error('Google Sheets returned an invalid database response');
  const hasRemoteData=Object.keys(response.data).length>0;
  if(hasRemoteData){
    db={...db,...response.data,settings:{...db.settings,...(response.data.settings||{})}};
  }else{
    // First connection to a newly created sheet: seed it with this device's current data.
    await saveRemote();
  }
  localSave();
}
async function saveRemote(){await jsonp({action:'saveAll',payload:JSON.stringify(db)})}
async function persist(){
  // Always keep a local recovery copy before attempting cloud synchronisation.
  localSave();
  if(!apiUrl){$('storage-status').textContent='Local storage — not synced';return true}
  try{
    await saveRemote();
    localStorage.removeItem('retaildesk_v2_sync_pending');
    $('storage-status').textContent='Google Sheets connected';
    return true;
  }catch(error){
    localStorage.setItem('retaildesk_v2_sync_pending','1');
    $('storage-status').textContent='Sync pending — local copy saved';
    $('api-message').textContent='Local copy saved, but Google Sheets sync failed: '+error.message;
    toast('Saved on this device; cloud sync pending');
    return true;
  }
}
function setUser(u){currentUser=u;$('user-name').textContent=u.name;$('user-role').textContent=u.role;$('user-avatar').textContent=u.name.slice(0,1).toUpperCase();$('welcome-name').textContent=u.name.split(' ')[0];document.querySelectorAll('[data-admin]').forEach(el=>el.hidden=u.role!=='Admin');}
function showLogin(){if(!currentUser)$('login-modal').showModal()}
function page(name){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===name));$('page-heading').textContent=({pos:'Billing / POS',products:'Products & Stock',purchases:'Purchases',customers:'Customers',suppliers:'Suppliers',expenses:'Expenses',reports:'Reports',users:'Staff & Access',settings:'Settings',balances:'Customer balances',stocktake:'Stock adjustment',returns:'Sales & purchase returns',advanced:'Advanced profit reports'})[name]||'Dashboard';$('sidebar').classList.remove('mobile-open');$('mobile-nav-backdrop').classList.remove('show');$('mobile-menu').setAttribute('aria-expanded','false');renderPage(name)}
function renderPage(name){if(name==='dashboard')renderDashboard();if(name==='products')renderProducts();if(name==='pos')renderPOS();if(name==='purchases')renderPurchases();if(name==='customers')renderCustomers();if(name==='suppliers')renderSuppliers();if(name==='expenses')renderExpenses();if(name==='reports')renderReports();if(name==='balances')renderBalances();if(name==='stocktake')renderStocktake();if(name==='returns')renderReturns();if(name==='advanced')renderAdvanced();if(name==='users')renderUsers();if(name==='settings')renderSettings()}
function renderDashboard(){let start=new Date();start.setHours(0,0,0,0);let today=db.sales.filter(s=>new Date(s.date)>=start),revenue=today.reduce((a,s)=>a+ +s.total,0),cost=today.reduce((a,s)=>a+ +s.costTotal,0),low=db.products.filter(p=>+p.stock<=+p.reorder);$('m-sales').textContent=money(revenue);$('m-sales-count').textContent=today.length+' bills today';$('m-profit').textContent=money(revenue-cost);$('m-products').textContent=db.products.length;$('m-stock-units').textContent=db.products.reduce((a,p)=>a+(+p.stock||0),0)+' units in stock';$('m-low').textContent=low.length;$('dash-bills').innerHTML=[...today].reverse().slice(0,6).map(s=>`<tr><td class="cell-main">${esc(s.invoice)}</td><td>${new Date(s.date).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</td><td>${esc(s.customerName)}</td><td>${esc(s.payment)}</td><td><b>${money(s.total)}</b></td></tr>`).join('')||'<tr><td colspan="5" class="empty">No bills today yet.</td></tr>';$('dash-alerts').innerHTML=low.slice(0,7).map(p=>`<div class="alert-row"><div><b>${esc(p.name)}</b><small>${esc(p.sku||'No SKU')} · reorder at ${p.reorder}</small></div><span class="alert-count">${p.stock} left</span></div>`).join('')||'<div class="empty">All products are above reorder levels.</div>'}
function renderProducts(){let q=($('product-search')?.value||'').toLowerCase(),list=db.products.filter(p=>(p.name+' '+p.sku+' '+p.category).toLowerCase().includes(q));$('product-count').textContent=list.length+' products';$('products-table').innerHTML=list.map(p=>`<tr><td>${dateText(p.date)}</td><td class="cell-main">${esc(p.name)}</td><td>${esc(p.sku)}</td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td>${money(p.cost)}</td><td><span class="pill ${+p.stock<=+p.reorder?'low':''}">${p.stock} ${+p.stock<=+p.reorder?'Low':'In stock'}</span></td><td>${p.reorder}</td><td><button class="action-link" data-edit="product" data-id="${esc(p.id)}">Edit</button><button class="action-link danger" data-delete="product" data-id="${esc(p.id)}">Delete</button></td></tr>`).join('')||'<tr><td colspan="9" class="empty">No products found.</td></tr>'}
function renderPOS(){let q=($('pos-search').value||'').toLowerCase();$('pos-product-grid').innerHTML=db.products.filter(p=>(p.name+' '+p.sku).toLowerCase().includes(q)).map(p=>`<button class="product-tile" data-add-cart="${esc(p.id)}" ${+p.stock<=0?'disabled':''}><b>${esc(p.name)}</b><small>${esc(p.sku)} · ${p.stock} available</small><strong>${money(p.price)}</strong><em>＋ Add</em></button>`).join('')||'<div class="empty">No matching products.</div>';let selected=$('pos-customer').value;$('pos-customer').innerHTML=db.customers.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');if(selected&&db.customers.some(c=>c.id===selected))$('pos-customer').value=selected;if(!$('bill-date').value)$('bill-date').value=todayInput();updatePOSPreviousBalance();renderCart()}
function renderCart(){let qty=cart.reduce((a,x)=>a+x.qty,0),sub=cart.reduce((a,x)=>a+x.qty*x.price,0),disc=Math.max(0,+$('bill-discount').value||0),total=Math.max(0,sub-disc);$('cart-count').textContent=qty+' items';$('cart-subtotal').textContent=money(sub);$('cart-total').textContent=money(total);$('cart-lines').innerHTML=cart.map(x=>`<div class="cart-line"><div><b>${esc(x.name)}</b><small>${money(x.price)} each · ${money(x.qty*x.price)}</small><div class="qty-tools"><button data-cart-minus="${x.id}">−</button><strong>${x.qty}</strong><button data-cart-plus="${x.id}">＋</button><button class="action-link danger" data-cart-remove="${x.id}">Remove</button></div></div><b>${money(x.qty*x.price)}</b></div>`).join('')||'<div class="empty">Select a product to begin.</div>';let paid=$('amount-paid');if(document.activeElement!==paid)paid.value=total.toFixed(2)}
function updatePOSPreviousBalance(){let c=db.customers.find(x=>x.id===$('pos-customer').value),l=c?customerLedger(c.id):{balance:0};$('pos-previous-balance').textContent='Previous outstanding balance (before this bill): '+money(l.balance);$('pos-previous-balance').dataset.balance=String(l.balance)}
function renderPurchases(){$('purchase-count').textContent=db.purchases.length;$('purchase-value').textContent=money(db.purchases.reduce((a,p)=>a+ +p.total,0));$('purchases-table').innerHTML=[...db.purchases].reverse().map(p=>`<tr><td class="cell-main">${esc(p.ref)}</td><td>${new Date(p.date).toLocaleDateString('en-IN')}</td><td>${esc(p.supplierName)}</td><td>${esc(p.productName)} × ${p.qty}</td><td>${money(p.total)}</td><td>${esc(p.note||'—')}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No purchases recorded.</td></tr>'}
function renderCustomers(){let q=$('customer-search').value.toLowerCase(),a=db.customers.filter(c=>(c.name+c.phone+c.email).toLowerCase().includes(q));$('customer-count').textContent=a.length+' customers';$('customers-table').innerHTML=a.map(c=>{let ss=db.sales.filter(s=>s.customerId===c.id);return `<tr><td>${dateText(c.date)}</td><td class="cell-main">${esc(c.name)}</td><td>${esc(c.phone||'—')}</td><td>${esc(c.email||'—')}</td><td>${ss.length}</td><td>${money((+c.openingBalance||0)+ss.reduce((v,s)=>v+ +s.total,0))}</td><td><button class="action-link" data-edit="customer" data-id="${esc(c.id)}">Edit</button>${c.id!=='C-WALKIN'?`<button class="action-link danger" data-delete="customer" data-id="${esc(c.id)}">Delete</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="7" class="empty">No customers found.</td></tr>'}
function renderSuppliers(){let q=$('supplier-search').value.toLowerCase(),a=db.suppliers.filter(s=>(s.name+s.contact+s.phone+s.email).toLowerCase().includes(q));$('supplier-count').textContent=a.length+' suppliers';$('suppliers-table').innerHTML=a.map(s=>`<tr><td>${dateText(s.date)}</td><td class="cell-main">${esc(s.name)}</td><td>${esc(s.contact||'—')}</td><td>${esc(s.phone||'—')}</td><td>${esc(s.email||'—')}</td><td>${esc(s.address||'—')}</td><td><button class="action-link" data-edit="supplier" data-id="${esc(s.id)}">Edit</button><button class="action-link danger" data-delete="supplier" data-id="${esc(s.id)}">Delete</button></td></tr>`).join('')||'<tr><td colspan="7" class="empty">No suppliers added.</td></tr>'}
function renderExpenses(){$('expense-count').textContent=db.expenses.length;$('expense-value').textContent=money(db.expenses.reduce((a,e)=>a+ +e.amount,0));$('expenses-table').innerHTML=[...db.expenses].reverse().map(e=>`<tr><td>${new Date(e.date).toLocaleDateString('en-IN')}</td><td>${esc(e.category)}</td><td>${esc(e.description)}</td><td>${esc(e.payment)}</td><td><b>${money(e.amount)}</b></td><td><button class="action-link danger" data-delete="expense" data-id="${esc(e.id)}">Delete</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty">No expenses recorded.</td></tr>'}
function reportRange(){let v=$('report-period').value,now=new Date(),from=new Date(0);if(v==='today'){from=new Date();from.setHours(0,0,0,0)}else if(v==='month')from=new Date(now.getFullYear(),now.getMonth(),1);else if(v!=='all')from=new Date(Date.now()-Number(v)*86400000);return s=>new Date(s.date)>=from}
function renderReports(){let filter=reportRange(),sales=db.sales.filter(filter),expenses=db.expenses.filter(filter),purchases=db.purchases.filter(filter),rev=sales.reduce((a,s)=>a+ +s.total,0),cogs=sales.reduce((a,s)=>a+ +s.costTotal,0),exp=expenses.reduce((a,e)=>a+ +e.amount,0);$('r-sales').textContent=money(rev);$('r-cogs').textContent=money(cogs);$('r-gross').textContent=money(rev-cogs);$('r-expenses').textContent=money(exp);let rows={};sales.forEach(s=>{let d=new Date(s.date).toLocaleDateString('en-IN',{day:'2-digit',month:'short'});rows[d]=(rows[d]||0)+ +s.total});let entries=Object.entries(rows).slice(-9),max=Math.max(1,...entries.map(x=>x[1]));$('sales-chart').innerHTML=entries.map(([d,v])=>`<div class="bar-col"><em>${money(v)}</em><div class="bar" style="height:${Math.max(2,v/max*125)}px"></div><small>${d}</small></div>`).join('')||'<div class="empty">No sales in this period.</div>';$('report-summary').innerHTML=[['Bills completed',sales.length],['Purchases recorded',purchases.length],['Purchase value',money(purchases.reduce((a,p)=>a+ +p.total,0))],['Operating expenses',money(exp)],['Estimated net after expenses',money(rev-cogs-exp)]].map(([k,v])=>`<div class="summary-row"><span>${k}</span><b>${v}</b></div>`).join('')}
function renderUsers(){$('users-table').innerHTML=db.users.map(u=>`<tr><td>${dateText(u.date)}</td><td class="cell-main">${esc(u.name)}</td><td>${esc(u.username)}</td><td>${esc(u.role)}</td><td><span class="pill">${u.active?'Active':'Disabled'}</span></td><td><button class="action-link" data-edit="user" data-id="${esc(u.id)}">Edit</button>${u.username!=='admin'?`<button class="action-link danger" data-delete="user" data-id="${esc(u.id)}">Delete</button>`:''}</td></tr>`).join('')}
function renderSettings(){$('shop-name').value=db.settings.shopName||'';$('shop-phone').value=db.settings.phone||'';$('shop-address').value=db.settings.address||'';$('shop-footer').value=db.settings.footer||'';$('api-url').value=apiUrl}

function customerLedger(customerId){
 const bills=db.sales.filter(s=>s.customerId===customerId);
 const billed=bills.reduce((a,s)=>a+(+s.total||0),0);
 const returns=db.salesReturns.filter(r=>r.customerId===customerId).reduce((a,r)=>a+(+r.value||0),0);
 const collected=bills.reduce((a,s)=>a+(+s.paid||0),0)+db.payments.filter(p=>p.customerId===customerId).reduce((a,p)=>a+(+p.amount||0),0);
 const opening=Number(db.customers.find(c=>c.id===customerId)?.openingBalance||0);
 return {bills,billed,returns,collected,opening,balance:opening+billed-returns-collected};
}
function renderBalances(){
 const q=($('balance-search').value||'').toLowerCase(), customers=db.customers.filter(c=>(c.name+' '+c.phone).toLowerCase().includes(q));
 const ledgers=customers.map(c=>({c,...customerLedger(c.id)}));
 $('balance-count').textContent=customers.length+' customers';
 $('balance-outstanding').textContent=money(ledgers.reduce((a,x)=>a+Math.max(0,x.balance),0));
 $('balance-collected').textContent=money(db.payments.reduce((a,p)=>a+(+p.amount||0),0));
 $('balances-table').innerHTML=ledgers.map(x=>`<tr><td class="cell-main">${esc(x.c.name)}</td><td>${esc(x.c.phone||'—')}</td><td>${x.bills.length}</td><td>${money(x.opening)}</td><td>${money(x.billed)}</td><td>${money(x.collected)}</td><td><span class="pill ${x.balance>0?'due':''}">${money(x.balance)}</span></td><td>${x.balance>0?`<button class="action-link" data-collect="${esc(x.c.id)}">Collect</button>`:'—'}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">No customers found.</td></tr>';
 $('collections-table').innerHTML=[...db.payments].reverse().slice(0,30).map(p=>`<tr><td>${new Date(p.date).toLocaleString('en-IN')}</td><td>${esc(p.customerName)}</td><td>${esc(p.method)}</td><td>${esc(p.note||'—')}</td><td><b>${money(p.amount)}</b></td></tr>`).join('')||'<tr><td colspan="5" class="empty">No customer payments collected.</td></tr>';
}
function openCollection(customerId){
 $('collection-customer').innerHTML=db.customers.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 if(customerId)$('collection-customer').value=customerId;
 $('collection-date').value=todayInput();updateCollectionBalance();$('collection-modal').showModal();
}
function updateCollectionBalance(){let c=db.customers.find(x=>x.id===$('collection-customer').value);if(!c)return;let l=customerLedger(c.id);$('collection-balance').textContent='Outstanding balance: '+money(l.balance);$('collection-amount').max=Math.max(0,l.balance).toFixed(2)}
function renderStocktake(){
 if($('stocktake-date')&&!$('stocktake-date').value)$('stocktake-date').value=todayInput();
 $('stocktake-units').textContent=db.products.reduce((a,p)=>a+(+p.stock||0),0);
 $('adjustment-count').textContent=db.stockAdjustments.length;
 $('stocktake-table').innerHTML=db.products.map(p=>`<tr><td class="cell-main">${esc(p.name)}</td><td>${esc(p.sku)}</td><td>${p.stock}</td><td><input class="counted-qty" type="number" min="0" step="1" value="${p.stock}" data-count-id="${esc(p.id)}" style="width:95px"></td><td id="diff-${esc(p.id)}">0</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No products.</td></tr>';
 document.querySelectorAll('.counted-qty').forEach(inp=>inp.oninput=()=>{let p=db.products.find(x=>x.id===inp.dataset.countId);$('diff-'+p.id).textContent=(+inp.value-(+p.stock||0))});
 $('adjustments-table').innerHTML=[...db.stockAdjustments].reverse().slice(0,80).map(a=>`<tr><td>${new Date(a.date).toLocaleString('en-IN')}</td><td>${esc(a.productName)}</td><td>${esc(a.type)}</td><td>${a.delta>0?'+':''}${a.delta}</td><td>${esc(a.reason)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No stock adjustments recorded.</td></tr>';
}
function openAdjustment(){$('adjust-product').innerHTML=db.products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} (on hand: ${p.stock})</option>`).join('');$('adjust-form').reset();$('adjust-date').value=todayInput();$('adjust-modal').showModal()}
function renderReturns(){
 $('sales-return-total').textContent=money(db.salesReturns.reduce((a,r)=>a+(+r.value||0),0));
 $('purchase-return-total').textContent=money(db.purchaseReturns.reduce((a,r)=>a+(+r.value||0),0));
 $('sales-returns-table').innerHTML=[...db.salesReturns].reverse().map(r=>`<tr><td>${new Date(r.date).toLocaleDateString('en-IN')}</td><td>${esc(r.id)}</td><td>${esc(r.invoice)}</td><td>${esc(r.customerName)}</td><td>${esc(r.productName)}</td><td>${r.qty}</td><td>${money(r.value)}</td><td>${r.restock?'Restocked':'Damaged'}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">No sales returns recorded.</td></tr>';
 $('purchase-returns-table').innerHTML=[...db.purchaseReturns].reverse().map(r=>`<tr><td>${new Date(r.date).toLocaleDateString('en-IN')}</td><td>${esc(r.id)}</td><td>${esc(r.supplierName)}</td><td>${esc(r.productName)}</td><td>${r.qty}</td><td>${money(r.value)}</td><td>${esc(r.reason)}</td></tr>`).join('')||'<tr><td colspan="7" class="empty">No purchase returns recorded.</td></tr>';
}
function openSalesReturn(){
 let returned={};db.salesReturns.forEach(r=>returned[r.saleId+'|'+r.productId]=(returned[r.saleId+'|'+r.productId]||0)+r.qty);
 $('return-invoice').innerHTML=db.sales.map(s=>`<option value="${esc(s.id)}">${esc(s.invoice)} — ${esc(s.customerName)} — ${money(s.total)}</option>`).join('');
 if(!db.sales.length){toast('There are no sales to return');return}
 $('sales-return-date').value=todayInput();updateReturnLines();$('sales-return-modal').showModal();
}
function updateReturnLines(){
 let s=db.sales.find(x=>x.id===$('return-invoice').value);if(!s)return;
 $('return-line').innerHTML=(s.items||[]).map((it,i)=>{let returned=db.salesReturns.filter(r=>r.saleId===s.id&&r.productId===it.id).reduce((a,r)=>a+r.qty,0);return `<option value="${i}" data-rem="${Math.max(0,it.qty-returned)}">${esc(it.name)} · sold ${it.qty}, returnable ${Math.max(0,it.qty-returned)}</option>`}).filter((x)=>true).join('');
 updateReturnPreview();
}
function updateReturnPreview(){let s=db.sales.find(x=>x.id===$('return-invoice').value),i=+$('return-line').value,it=s?.items?.[i];if(!it)return;let rem=+$('return-line').selectedOptions[0]?.dataset.rem||0;$('return-qty').max=rem;$('return-preview').textContent='Maximum returnable: '+rem+' · Estimated credit: '+money(Math.max(0,+$('return-qty').value||0)*it.price*(1-(s.discount/(s.subtotal||1))))}
function openPurchaseReturn(){
 $('purchase-return-source').innerHTML=db.purchases.map(p=>`<option value="${esc(p.id)}">${esc(p.ref)} — ${esc(p.productName)} — ${esc(p.supplierName)} — qty ${p.qty}</option>`).join('');
 if(!db.purchases.length){toast('There are no purchase records to return');return}
 let p=db.purchases[0];$('purchase-return-cost').value=p.cost;$('purchase-return-date').value=todayInput();$('purchase-return-modal').showModal();
}
function renderAdvanced(){
 let period=$('advanced-period').value,from=new Date(0),now=new Date();if(period==='today'){from=new Date();from.setHours(0,0,0,0)}else if(period==='month')from=new Date(now.getFullYear(),now.getMonth(),1);else if(period!=='all')from=new Date(Date.now()-Number(period)*86400000);
 let inRange=x=>new Date(x.date)>=from,sales=db.sales.filter(inRange),returns=db.salesReturns.filter(inRange),expenses=db.expenses.filter(inRange);
 let revenue=sales.reduce((a,s)=>a+(+s.total||0),0),cogs=sales.reduce((a,s)=>a+(+s.costTotal||0),0),returnValue=returns.reduce((a,r)=>a+(+r.value||0),0),returnCost=returns.filter(r=>r.restock).reduce((a,r)=>a+(+r.costTotal||0),0),expense=expenses.reduce((a,e)=>a+(+e.amount||0),0),netRevenue=revenue-returnValue,gross=netRevenue-(cogs-returnCost);
 $('a-net-sales').textContent=money(netRevenue);$('a-gross').textContent=money(gross);$('a-returns').textContent=money(returnValue);$('a-net').textContent=money(gross-expense);
 let productRows=db.products.map(p=>{let sold=0,allocatedRevenue=0,cost=0;sales.forEach(s=>{let lines=(s.items||[]).filter(i=>i.id===p.id),lineGross=lines.reduce((v,i)=>v+i.qty*i.price,0),allGross=(s.items||[]).reduce((v,i)=>v+i.qty*i.price,0);sold+=lines.reduce((v,i)=>v+i.qty,0);allocatedRevenue+=lineGross-(allGross?lineGross*(+s.discount||0)/allGross:0);cost+=lines.reduce((v,i)=>v+i.qty*(i.cost??p.cost),0)});let ret=returns.filter(r=>r.productId===p.id).reduce((a,r)=>a+r.qty,0),retRev=returns.filter(r=>r.productId===p.id).reduce((a,r)=>a+r.value,0),returnedCost=returns.filter(r=>r.productId===p.id&&r.restock).reduce((a,r)=>a+r.costTotal,0),netQty=sold-ret,rev=allocatedRevenue-retRev,netCost=cost-returnedCost,profit=rev-netCost;return {p,sold,netQty,rev,cost:netCost,profit,margin:rev>0?profit/rev*100:0}}).filter(x=>x.sold||x.rev);
 $('profit-products').innerHTML=productRows.map(x=>`<tr><td class="cell-main">${esc(x.p.name)}</td><td>${x.netQty}</td><td>${money(x.rev)}</td><td>${money(x.cost)}</td><td>${money(x.profit)}</td><td>${x.margin.toFixed(1)}%</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No product sales in this period.</td></tr>';
 $('profit-bridge').innerHTML=[['Gross sales',money(revenue)],['Sales returns / credits',money(-returnValue)],['Net sales',money(netRevenue)],['Cost of goods sold',money(-cogs)],['Returned stock cost recovered',money(returnCost)],['Estimated gross profit',money(gross)],['Operating expenses',money(-expense)],['Estimated net result',money(gross-expense)]].map(([k,v])=>`<div class="summary-row"><span>${k}</span><b>${v}</b></div>`).join('');
}
function exportAdvanced(){let rows=[['Product','Qty sold net of returns','Net revenue after allocated discounts and returns','Estimated cost after restocked returns','Gross profit','Margin %']];db.products.forEach(p=>{let sold=0,rev=0,cost=0;db.sales.forEach(s=>{let lines=(s.items||[]).filter(i=>i.id===p.id),gross=lines.reduce((a,i)=>a+i.qty*i.price,0),all=(s.items||[]).reduce((a,i)=>a+i.qty*i.price,0);sold+=lines.reduce((a,i)=>a+i.qty,0);rev+=gross-(all?gross*(+s.discount||0)/all:0);cost+=lines.reduce((a,i)=>a+i.qty*(i.cost??p.cost),0)});let ret=db.salesReturns.filter(r=>r.productId===p.id),retQty=ret.reduce((a,r)=>a+r.qty,0),retValue=ret.reduce((a,r)=>a+r.value,0),restockCost=ret.filter(r=>r.restock).reduce((a,r)=>a+r.costTotal,0);rev-=retValue;cost-=restockCost;let profit=rev-cost;if(sold)rows.push([p.name,sold-retQty,rev,cost,profit,rev?profit/rev*100:0])});download('retaildesk-product-profitability.csv',rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv')}

const schemas={
product:{title:'Product',fields:[['date','Entry date','date',true],['name','Product name','text',true],['sku','SKU / code','text'],['category','Category','text'],['price','Selling price (₹)','number',true],['cost','Purchase cost (₹)','number',true],['stock','Opening / current stock','number',true],['reorder','Reorder level','number',true]]},
customer:{title:'Customer',fields:[['date','Entry date','date',true],['name','Customer name','text',true],['phone','Phone','tel'],['email','Email','email'],['address','Address','text'],['openingBalance','Previous outstanding balance (₹)','number']]},
supplier:{title:'Supplier',fields:[['date','Entry date','date',true],['name','Supplier name','text',true],['contact','Contact person','text'],['phone','Phone','tel'],['email','Email','email'],['address','Address','text']]},
expense:{title:'Expense',fields:[['date','Expense date','date',true],['category','Category','select',true,['Rent','Electricity','Wages','Transport','Maintenance','Packaging','Other']],['description','Description','text',true],['amount','Amount (₹)','number',true],['payment','Payment method','select',true,['Cash','UPI','Card','Bank transfer']]]},
user:{title:'Staff user',fields:[['date','Entry date','date',true],['name','Full name','text',true],['username','Username','text',true],['password','Password','password',true],['role','Role','select',true,['Admin','Staff']]]}
};
function openEntity(type,obj=null){entityType=type;editingId=obj?.id||null;let sc=schemas[type];$('entity-title').textContent=(obj?'Edit ':'Add ')+sc.title;$('entity-kicker').textContent=sc.title.toUpperCase();$('entity-fields').innerHTML=sc.fields.map(([key,label,kind,req,opts])=>`<label>${label}${kind==='select'?`<select name="${key}" ${req?'required':''}>${opts.map(o=>`<option>${o}</option>`).join('')}</select>`:`<input name="${key}" type="${kind}" ${req?'required':''} ${kind==='number'?'min="0" step="0.01"':''} ${kind==='date'?'value="'+todayInput()+'"':''}>`}</label>`).join('');sc.fields.forEach(([key,,kind])=>{let el=$('entity-fields').querySelector(`[name="${key}"]`);if(el&&obj)el.value=kind==='date'?(obj[key]?String(obj[key]).slice(0,10):todayInput()):(obj[key]??'')});$('entity-modal').showModal()}
$('entity-form').onsubmit=async e=>{e.preventDefault();let sc=schemas[entityType],obj={};sc.fields.forEach(([k,,kind])=>{let v=e.target.elements[k].value;obj[k]=kind==='number'?Number(v):kind==='date'?dateToIso(v):v.trim()});if(entityType==='user'){obj.active=true;if(!editingId&&db.users.some(u=>u.username===obj.username)){toast('Username already exists');return}}let arr={product:'products',customer:'customers',supplier:'suppliers',expense:'expenses',user:'users'}[entityType];if(editingId){let old=db[arr].find(x=>x.id===editingId);obj.id=editingId;if(entityType==='user')obj.active=old.active;db[arr]=db[arr].map(x=>x.id===editingId?obj:x)}else{obj.id=uid(entityType.toUpperCase());db[arr].push(obj)}if(await persist()){$('entity-modal').close();renderPage(entityType==='product'?'products':entityType==='customer'?'customers':entityType==='supplier'?'suppliers':entityType==='expense'?'expenses':'users');renderDashboard();toast(sc.title+' saved')}}
function deleteRecord(type,id){if(!confirm('Delete this record?'))return;let arr={product:'products',customer:'customers',supplier:'suppliers',expense:'expenses',user:'users'}[type];db[arr]=db[arr].filter(x=>x.id!==id);persist().then(()=>{renderPage(type==='product'?'products':type==='customer'?'customers':type==='supplier'?'suppliers':type==='expense'?'expenses':'users');renderDashboard();toast('Record deleted')})}
function openPurchase(){if(!db.products.length){toast('Add a product first');return} $('buy-supplier').innerHTML=db.suppliers.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');$('buy-product').innerHTML=db.products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');$('buy-cost').value=db.products[0].cost;$('purchase-date').value=todayInput();$('purchase-modal').showModal()}
$('buy-product').onchange=()=>{$('buy-cost').value=db.products.find(p=>p.id===$('buy-product').value)?.cost||0};
$('purchase-form').onsubmit=async e=>{e.preventDefault();let p=db.products.find(x=>x.id===$('buy-product').value),sup=db.suppliers.find(x=>x.id===$('buy-supplier').value);if(!p){toast('Select a product');return}let qty=+$('buy-qty').value,cost=+$('buy-cost').value;p.stock=+p.stock+qty;p.cost=cost;db.purchases.push({id:uid('BUY'),ref:uid('PUR'),date:dateToIso($('purchase-date').value),supplierId:sup?.id||'',supplierName:sup?.name||'Unspecified supplier',productId:p.id,productName:p.name,qty,cost,total:qty*cost,note:$('buy-note').value});if(await persist()){$('purchase-modal').close();renderPurchases();renderDashboard();toast('Purchase recorded and stock updated')}}
function completeSale(){if(!cart.length){toast('Add at least one product');return}let subtotal=cart.reduce((a,x)=>a+x.qty*x.price,0),discount=Math.max(0,+$('bill-discount').value||0);if(discount>subtotal){toast('Discount cannot exceed subtotal');return}let total=subtotal-discount,paid=Math.max(0,+$('amount-paid').value||0),customer=db.customers.find(c=>c.id===$('pos-customer').value)||db.customers[0],previousBalance=customer?customerLedger(customer.id).balance:0;for(let line of cart){let p=db.products.find(x=>x.id===line.id);if(!p||p.stock<line.qty){toast('Insufficient stock for '+line.name);return}}let costTotal=0;cart.forEach(line=>{let p=db.products.find(x=>x.id===line.id);costTotal+=p.cost*line.qty;line.cost=+p.cost;p.stock-=line.qty});let sale={id:uid('SALE'),invoice:'INV-'+dateToIso($('bill-date').value).slice(0,10).replaceAll('-','')+'-'+String(db.sales.length+1).padStart(4,'0'),date:dateToIso($('bill-date').value),previousBalance,outstandingAfterSale:previousBalance+Math.max(0,total-paid),customerId:customer?.id||'',customerName:customer?.name||'Walk-in Customer',items:cart.map(x=>({...x})),subtotal,discount,total,paid,due:Math.max(0,total-paid),payment:$('payment-method').value,costTotal};db.sales.push(sale);persist().then(ok=>{if(!ok)return;cart=[];$('bill-discount').value=0;renderPOS();renderDashboard();toast('Sale completed');printInvoice(sale)})}
function printInvoice(s){let shop=db.settings,rows=s.items.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.qty}</td><td>${money(x.price)}</td><td>${money(x.qty*x.price)}</td></tr>`).join(''),w=window.open('','_blank','width=760,height=780');if(!w){toast('Allow pop-ups to print invoice');return}w.document.write(`<!doctype html><html><head><title>${esc(s.invoice)}</title><style>body{font:14px Arial;color:#222;padding:28px;max-width:720px;margin:auto}h1{margin:0}small{color:#666}.head{text-align:center;border-bottom:1px solid #ddd;padding-bottom:18px}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}.totals{margin:20px 0 0 auto;width:260px}.totals p{display:flex;justify-content:space-between}.thanks{text-align:center;margin-top:45px;color:#666}@media print{button{display:none}}</style></head><body><div class="head"><h1>${esc(shop.shopName||'Retail Shop')}</h1><p>${esc(shop.address||'')}${shop.phone?'<br>Phone: '+esc(shop.phone):''}</p><h2>SALES RECEIPT</h2><small>Invoice: ${esc(s.invoice)} · ${new Date(s.date).toLocaleString('en-IN')}</small></div><p><b>Customer:</b> ${esc(s.customerName)}</p><p><b>Previous balance:</b> ${money(s.previousBalance??0)}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table><div class="totals"><p><span>Subtotal</span><b>${money(s.subtotal)}</b></p><p><span>Discount</span><b>${money(s.discount)}</b></p><p><span>Total</span><b>${money(s.total)}</b></p><p><span>Paid (${esc(s.payment)})</span><b>${money(s.paid)}</b></p><p><span>Balance due on this bill</span><b>${money(s.due)}</b></p><p><span>Total customer outstanding after bill</span><b>${money(s.outstandingAfterSale??((s.previousBalance||0)+(s.due||0)))}</b></p></div><p class="thanks">${esc(shop.footer||'Thank you')}<br><small>Not a GST tax invoice. GST not charged.</small></p><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close()}
function csvExport(){let rows=[['Invoice','Date','Customer','Payment','Subtotal','Discount','Total','Paid','Due'],...db.sales.map(s=>[s.invoice,s.date,s.customerName,s.payment,s.subtotal,s.discount,s.total,s.paid,s.due])];let csv=rows.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');download('retaildesk-sales.csv',csv,'text/csv')}
function download(name,content,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([content],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
function backup(){download('retaildesk-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(db,null,2),'application/json')}
$('restore-file').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let data=JSON.parse(await f.text());if(!data.products||!data.sales)throw Error('Invalid backup file');if(!confirm('Replace the current app data with this backup?'))return;db=data;await persist();renderPage('dashboard');toast('Backup restored')}catch(err){toast('Restore failed: '+err.message)}e.target.value=''};
$('save-shop').onclick=async()=>{db.settings={shopName:$('shop-name').value.trim(),phone:$('shop-phone').value.trim(),address:$('shop-address').value.trim(),footer:$('shop-footer').value.trim()};if(await persist())toast('Shop details saved')};
$('save-api').onclick=async()=>{
  const u=$('api-url').value.trim();
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/.test(u)){
    toast('Paste the complete deployed Apps Script URL ending in /exec');return;
  }
  const previousUrl=apiUrl;apiUrl=u;$('api-message').textContent='Testing Google Sheets connection…';
  try{
    await jsonp({action:'ping'});
    localStorage.setItem(APIKEY,apiUrl);
    localStorage.removeItem('retaildesk_v2_sync_pending');
    await loadRemote();
    $('storage-status').textContent='Google Sheets connected';
    $('api-message').textContent='Connected. This device is now using the shared Google Sheets database.';
    renderPage('dashboard');toast('Google Sheets connected');
  }catch(error){
    apiUrl=previousUrl;
    $('api-message').textContent=error.message;
    toast('Connection failed: '+error.message);
  }
};
$('local-mode').onclick=()=>{apiUrl='';localStorage.removeItem(APIKEY);$('storage-status').textContent='Local demo storage';$('api-message').textContent='Using this browser’s local storage.';localSave();toast('Switched to local storage')};
$('backup-data').onclick=backup;$('export-report').onclick=csvExport;$('report-period').onchange=renderReports;
$('new-product').onclick=()=>openEntity('product');$('new-customer').onclick=()=>openEntity('customer');$('new-supplier').onclick=()=>openEntity('supplier');$('new-expense').onclick=()=>openEntity('expense');$('new-user').onclick=()=>openEntity('user');$('new-purchase').onclick=openPurchase;
$('pos-search').oninput=renderPOS;$('pos-customer').onchange=updatePOSPreviousBalance;$('bill-date').value=todayInput();$('bill-discount').oninput=renderCart;$('complete-sale').onclick=completeSale;$('clear-cart').onclick=()=>{cart=[];renderCart()};
$('pos-product-grid').onclick=e=>{let id=e.target.closest('[data-add-cart]')?.dataset.addCart;if(!id)return;let p=db.products.find(x=>x.id===id),line=cart.find(x=>x.id===id);if(!p||p.stock<=0)return;if(line){if(line.qty>=p.stock){toast('Only '+p.stock+' available');return}line.qty++}else cart.push({id:p.id,name:p.name,price:+p.price,cost:+p.cost,qty:1});renderCart()};
$('cart-lines').onclick=e=>{let t=e.target,d=t.dataset;if(d.cartPlus||d.cartMinus||d.cartRemove){let id=d.cartPlus||d.cartMinus||d.cartRemove,l=cart.find(x=>x.id===id),p=db.products.find(x=>x.id===id);if(d.cartRemove)cart=cart.filter(x=>x.id!==id);else if(d.cartPlus){if(l.qty>=p.stock){toast('Stock limit reached');return}l.qty++}else if(d.cartMinus){l.qty--;if(l.qty<=0)cart=cart.filter(x=>x.id!==id)}renderCart()}};
$('products-table').onclick=$('customers-table').onclick=$('suppliers-table').onclick=$('expenses-table').onclick=$('users-table').onclick=e=>{let b=e.target.closest('[data-edit],[data-delete]');if(!b)return;let type=b.dataset.edit||b.dataset.delete,id=b.dataset.id;if(b.dataset.edit)openEntity(type,db[{product:'products',customer:'customers',supplier:'suppliers',user:'users'}[type]].find(x=>x.id===id));else deleteRecord(type,id)};
$('nav').onclick=e=>{let b=e.target.closest('[data-page]');if(!b)return;if(b.dataset.admin==='true'&&currentUser?.role!=='Admin'){toast('Admin access required');return}page(b.dataset.page)};
document.querySelectorAll('[data-open-page]').forEach(b=>b.onclick=()=>page(b.dataset.openPage));document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>$(b.dataset.dismiss).close());
['product-search','customer-search','supplier-search'].forEach((id)=>$(id).oninput=()=>({ 'product-search':renderProducts,'customer-search':renderCustomers,'supplier-search':renderSuppliers}[id])());
$('login-form').onsubmit=e=>{e.preventDefault();let u=db.users.find(x=>x.username===$('login-user').value.trim()&&x.password===$('login-pass').value&&x.active);if(!u){toast('Incorrect username or password');return}$('login-modal').close();setUser(u);page('dashboard')};
$('logout').onclick=()=>{currentUser=null;showLogin()};
$('mobile-menu').onclick=()=>{const open=$('sidebar').classList.toggle('mobile-open');$('mobile-nav-backdrop').classList.toggle('show',open);$('mobile-menu').setAttribute('aria-expanded',String(open))};
$('mobile-nav-backdrop').onclick=()=>{$('sidebar').classList.remove('mobile-open');$('mobile-nav-backdrop').classList.remove('show');$('mobile-menu').setAttribute('aria-expanded','false')};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('sidebar').classList.remove('mobile-open');$('mobile-nav-backdrop').classList.remove('show');$('mobile-menu').setAttribute('aria-expanded','false')}});

// V3 customer collections
$('new-collection').onclick=()=>openCollection();
$('collection-customer').onchange=updateCollectionBalance;
$('balances-table').onclick=e=>{let id=e.target.closest('[data-collect]')?.dataset.collect;if(id)openCollection(id)};
$('balance-search').oninput=renderBalances;
$('collection-form').onsubmit=async e=>{e.preventDefault();let c=db.customers.find(x=>x.id===$('collection-customer').value),amount=+$('collection-amount').value,ledger=customerLedger(c.id);if(!c||amount<=0||amount>ledger.balance+0.0001){toast('Enter an amount up to the outstanding balance');return}db.payments.push({id:uid('PAY'),date:dateToIso($('collection-date').value),customerId:c.id,customerName:c.name,amount,method:$('collection-method').value,note:$('collection-note').value});if(await persist()){$('collection-modal').close();renderBalances();renderCustomers();toast('Payment collection saved')}};
// Stock adjustment and stocktake
$('new-adjustment').onclick=openAdjustment;
$('adjust-form').onsubmit=async e=>{e.preventDefault();let p=db.products.find(x=>x.id===$('adjust-product').value),qty=+$('adjust-qty').value,type=$('adjust-type').value,old=+p.stock,next=type==='add'?old+qty:type==='remove'?old-qty:qty;if(next<0){toast('Stock cannot become negative');return}p.stock=next;db.stockAdjustments.push({id:uid('ADJ'),date:dateToIso($('adjust-date').value),productId:p.id,productName:p.name,type,delta:next-old,reason:$('adjust-reason').value});if(await persist()){$('adjust-modal').close();renderStocktake();renderDashboard();toast('Stock adjusted')}};
$('save-stocktake').onclick=async()=>{let changed=0;document.querySelectorAll('.counted-qty').forEach(inp=>{let p=db.products.find(x=>x.id===inp.dataset.countId),qty=Number(inp.value),delta=qty-p.stock;if(delta){db.stockAdjustments.push({id:uid('COUNT'),date:dateToIso($('stocktake-date').value),productId:p.id,productName:p.name,type:'Stocktake',delta,reason:'Physical stocktake'});p.stock=qty;changed++}});if(changed&&await persist()){renderStocktake();renderDashboard();toast(changed+' stock count(s) reconciled')}else if(!changed)toast('No stock differences found')};
// Sales returns
$('new-sales-return').onclick=openSalesReturn;
$('return-invoice').onchange=updateReturnLines;$('return-line').onchange=updateReturnPreview;$('return-qty').oninput=updateReturnPreview;
$('sales-return-form').onsubmit=async e=>{e.preventDefault();let sale=db.sales.find(s=>s.id===$('return-invoice').value),idx=+$('return-line').value,item=sale?.items?.[idx];if(!sale||!item)return;let qty=+$('return-qty').value,already=db.salesReturns.filter(r=>r.saleId===sale.id&&r.productId===item.id).reduce((a,r)=>a+r.qty,0),max=item.qty-already;if(qty<1||qty>max){toast('Return quantity exceeds quantity sold and remaining');return}let value=qty*item.price*(1-(sale.discount/(sale.subtotal||1))),restock=$('return-stock').value==='restock',product=db.products.find(p=>p.id===item.id);if(restock&&product)product.stock+=qty;let ret={id:uid('SRET'),date:dateToIso($('sales-return-date').value),saleId:sale.id,invoice:sale.invoice,customerId:sale.customerId,customerName:sale.customerName,productId:item.id,productName:item.name,qty,value,costTotal:qty*(item.cost??product?.cost??0),restock,reason:$('return-reason').value};db.salesReturns.push(ret);if(await persist()){$('sales-return-modal').close();renderReturns();renderBalances();renderDashboard();toast('Sales return saved; customer balance credited')}};
// Purchase returns
$('new-purchase-return').onclick=openPurchaseReturn;
$('purchase-return-source').onchange=()=>{let p=db.purchases.find(x=>x.id===$('purchase-return-source').value);if(p)$('purchase-return-cost').value=p.cost};
$('purchase-return-form').onsubmit=async e=>{e.preventDefault();let source=db.purchases.find(x=>x.id===$('purchase-return-source').value);if(!source)return;let qty=+$('purchase-return-qty').value,prior=db.purchaseReturns.filter(r=>r.purchaseId===source.id).reduce((a,r)=>a+r.qty,0),available=source.qty-prior;if(qty<1||qty>available){toast('Return quantity exceeds remaining purchased quantity');return}let p=db.products.find(x=>x.id===source.productId);if(!p||p.stock<qty){toast('Not enough current stock to return this quantity');return}p.stock-=qty;db.purchaseReturns.push({id:uid('PRET'),date:dateToIso($('purchase-return-date').value),purchaseId:source.id,supplierId:source.supplierId,supplierName:source.supplierName,productId:source.productId,productName:source.productName,qty,cost:+$('purchase-return-cost').value,value:qty*(+$('purchase-return-cost').value),reason:$('purchase-return-reason').value});if(await persist()){$('purchase-return-modal').close();renderReturns();renderDashboard();toast('Purchase return saved and stock reduced')}};
$('advanced-period').onchange=renderAdvanced;$('export-advanced').onclick=exportAdvanced;
// Daily Google Drive backup setup (Apps Script installs a once-daily trigger).
$('setup-daily-backup').onclick=async()=>{if(!apiUrl){toast('Connect Google Sheets first');return}try{await jsonp({action:'setupDailyBackup'});$('backup-status').textContent='Daily Google Drive backup trigger is installed (approximately 2 AM).';toast('Daily backup scheduled')}catch(err){toast('Backup setup failed: '+err.message)}};

(async()=>{localLoad();$('today').textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});if(apiUrl){try{await loadRemote();$('storage-status').textContent='Google Sheets connected'}catch(e){$('storage-status').textContent='Sync unavailable — local data';toast('Sheets unavailable; local data remains on this device')}}setUser(db.users.find(u=>u.username==='admin')||db.users[0]);renderPage('dashboard');if(!sessionStorage.getItem('rd_logged')){$('login-modal').showModal()}$('login-form').addEventListener('submit',()=>sessionStorage.setItem('rd_logged','1'))})();


// Progressive Web App: install prompt and offline app-shell caching.
let deferredInstallPrompt=null;
const installButton=document.getElementById('install-app');
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  deferredInstallPrompt=event;
  if(installButton) installButton.hidden=false;
});
if(installButton){
  installButton.addEventListener('click',async()=>{
    if(!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt=null;
    installButton.hidden=true;
  });
}
window.addEventListener('appinstalled',()=>{
  if(installButton) installButton.hidden=true;
  toast('RetailDesk installed successfully');
});
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./service-worker.js').catch(error=>{
      console.warn('RetailDesk offline support could not be enabled:',error);
    });
  });
}

// Retry a pending cloud save when connectivity returns. Do not overwrite a pending
// local transaction with a fresh remote read.
window.addEventListener('online', async()=>{
  if(!apiUrl) return;
  if(localStorage.getItem('retaildesk_v2_sync_pending')==='1'){
    try{await saveRemote();localStorage.removeItem('retaildesk_v2_sync_pending');$('storage-status').textContent='Google Sheets connected';$('api-message').textContent='Pending changes synchronised.';toast('Cloud sync completed');}
    catch(err){$('storage-status').textContent='Sync pending — local copy saved';}
  }else{
    try{await loadRemote();renderPage(document.querySelector('.page.active')?.id?.replace('page-','')||'dashboard');$('storage-status').textContent='Google Sheets connected';}
    catch(err){$('storage-status').textContent='Offline — local data available';}
  }
});
