const eatDateStr=i=>new Date(i||Date.now()).toLocaleDateString("en-CA",{timeZone:"Africa/Nairobi"});
const fmtOrderTime=i=>new Date(i).toLocaleString("en-KE",{timeZone:"Africa/Nairobi",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:true});
let startDate=eatDateStr(),endDate=eatDateStr();

function buildTabs(){
  const p=typeof getUserPerms==="function"?getUserPerms():{can_manage_menu:user.role==="OWNER"};
  const tabs=[{id:"Orders",label:"📋 "+lbl("order_noun","Orders")}];
  if(user.role==="OWNER"||p.can_manage_menu){
    tabs.push({id:"Catalog",label:"🏷️ "+lbl("catalog_noun","Catalog")});
    const on=!biz||biz.enable_onsite!==false,del=!biz||biz.enable_delivery!==false;
    if(on||del){const r=lbl("resource_noun","Spot");tabs.push({id:"Spots",label:"📍 "+(on&&del?r+"s & Zones":on?r+"s":"Zones")});}
  }
  if(user.role==="OWNER")tabs.push({id:"Settings",label:"⚙️ Setup"});
  document.getElementById("navTabs").innerHTML=tabs.map((t,i)=>'<button onclick="showTab(\''+t.id+'\')" id="btn'+t.id+'" class="tab-btn '+(i===0?"active":"")+'">'+t.label+'</button>').join("");
}

function showTab(id){["Orders","Catalog","Spots","Settings","SuperAdmin"].forEach(t=>{const el=document.getElementById("tab"+t);if(el)el.classList.toggle("hidden",t!==id);const b=document.getElementById("btn"+t);if(b)b.className="tab-btn"+(t===id?" active":"");});}
async function loadAllData(){const res=await db.from("businesses").select("*").eq("business_id",user.business_id).single();if(res.data){biz=res.data;document.getElementById("bizTitle").textContent=biz.business_name;await verifyActiveSession();}buildTabs();await loadOrders();const p=typeof getUserPerms==="function"?getUserPerms():{};if((user.role==="OWNER"||p.can_manage_menu)&&typeof renderOwner==="function")await renderOwner();}

async function loadOrders(){
  let q=db.from("orders").select("*").eq("business_id",user.business_id).order("created_at",{ascending:false});
  if(startDate)q=q.gte("created_at",new Date(startDate+"T00:00:00+03:00").toISOString());
  if(endDate)q=q.lte("created_at",new Date(endDate+"T23:59:59.999+03:00").toISOString());
  const res=await q.limit(startDate||endDate?200:60);
  orders=res.data||[];renderOrders();
}

function setFilter(f){filter=f;["ACTIVE","UNPAID","DELIVERED"].forEach(k=>{document.getElementById("flt"+k).className="tab-btn"+(k===f?" active":"");});renderOrders();}

function renderOrders(){
  const p=typeof getUserPerms==="function"?getUserPerms():{is_rider:user.role==="RIDER",can_collect_cash:user.role!=="RIDER"};
  const closed=["DELIVERED","COMPLETED","CANCELLED","FAILED_DELIVERY"],q=(typeof orderQuery==="string"?orderQuery:"").toLowerCase().trim();
  const list=orders.filter(o=>{
    const s=(o.order_status||"PENDING").toUpperCase(),paid=Boolean(o.mpesa_receipt)||["NEW_PAID","PAID","PREPARING","READY","OUT_FOR_DELIVERY","DELIVERED","FAILED_DELIVERY"].includes(s),isDineInCounter=s==="UNPAID_COUNTER"&&o.order_type==="ON_SITE";
    if(p.is_rider){
      if(filter==="DELIVERED")return closed.includes(s)&&o.assigned_rider_id===user.staff_id;
      if(o.order_type!=="DELIVERY")return false;
      if(s==="OUT_FOR_DELIVERY")return o.assigned_rider_id===user.staff_id;
      if(s==="READY"){
        const expired=!o.booked_at||(Date.now()-new Date(o.booked_at).getTime())>5*60000;
        return !o.booked_by_rider_id||expired||o.booked_by_rider_id===user.staff_id;
      }
      return false;
    }
    const tabOk=filter==="DELIVERED"?closed.includes(s):(filter==="UNPAID"?(!paid&&!closed.includes(s)):((paid||isDineInCounter)&&!closed.includes(s)));
    return tabOk&&(!q||String(o.order_number||"").includes(q)||String(o.customer_phone||"").includes(q)||String(o.recipient_phone||"").includes(q)||String(o.recipient_name||"").toLowerCase().includes(q));
  });
  document.getElementById("countBadge").textContent=list.length+" items";
  document.getElementById("ordersList").innerHTML=list.length?list.map(o=>{
    const s=(o.order_status||"PENDING").toUpperCase(),paid=Boolean(o.mpesa_receipt)||["NEW_PAID","PAID","PREPARING","READY","OUT_FOR_DELIVERY","DELIVERED","FAILED_DELIVERY"].includes(s);
    const items=Array.isArray(o.items_json)?o.items_json:JSON.parse(o.items_json||"[]"),where=o.order_type==="ON_SITE"?"🏠 "+lbl("onsite_label","On-Site")+": "+(o.table_or_spot||"-"):o.order_type==="DELIVERY"?"🛵 "+(o.delivery_address||"Delivery"):"🛍️ "+lbl("pickup_label","Takeaway");
    const cashTag=s==="UNPAID_COUNTER"?'<span style="background:rgba(245,158,11,0.16);color:#fbbf24;border:1px solid rgba(245,158,11,0.35);padding:2px 7px;border-radius:6px;font-size:11px;margin-left:6px;">💵 CASH AT COUNTER</span>':'';
    const rateHtml=o.rating?'<div style="margin-top:8px;"><span class="badge">'+'⭐'.repeat(o.rating)+(o.feedback_note?' • "'+o.feedback_note+'"':'')+'</span></div>':'';
    const failHtml=s==="FAILED_DELIVERY"?'<div style="margin-top:8px;color:#fca5a5;font-size:12px;">⚠️ '+(o.delivery_fail_reason||"Delivery failed")+'</div>':'';
    const recipHtml=o.order_type==="DELIVERY"&&o.recipient_name?'<div style="font-size:12px;color:#e2e8f0;margin-top:4px;">👤 Recipient: <b>'+o.recipient_name+'</b> (+'+(o.recipient_phone||o.customer_phone)+')</div>':'';
    const delivTag=o.order_type==="DELIVERY"&&o.delivery_fee_kes>0?'<div style="font-size:11px;color:#38bdf8;margin-top:4px;">🛵 Delivery Fee: KES '+o.delivery_fee_kes+' ('+(o.delivery_fee_status||"PENDING")+')</div>':'';
    const counterBtn=!paid&&!closed.includes(s)&&p.can_collect_cash?'<button onclick="collectCounterPay(\''+o.order_id+'\')" class="act-btn" style="background:#10b981;color:#fff;">💵 Paid at Counter</button>':'';
    const undoBtn=o.payment_method==="COUNTER"&&s==="NEW_PAID"&&(user.role==="OWNER"||o.paid_by_staff_id===user.staff_id)?'<button onclick="undoCounterPay(\''+o.order_id+'\','+o.order_number+')" class="act-btn" style="background:rgba(239,68,68,0.14);color:#fca5a5;border:1px solid rgba(239,68,68,0.35);">↩️ Undo Counter Pay</button>':'';
    const btns=(typeof buildOrderActions==="function"?buildOrderActions(o,s,closed):"")+counterBtn+undoBtn;
    return '<div class="order-card"><div style="display:flex;justify-content:space-between;align-items:center;"><span style="font-weight:800;font-size:16px;">No. '+o.order_number+' <small style="color:#94a3b8;font-size:12px;">('+s+')</small>'+cashTag+'</span><span style="color:#10b981;font-weight:800;">KES '+Number(o.total_kes).toLocaleString()+'</span></div><div style="font-size:12px;color:#94a3b8;margin-top:6px;">🕒 '+fmtOrderTime(o.created_at)+' • '+where+' • +'+o.customer_phone+'</div>'+recipHtml+delivTag+'<div class="items-box">'+items.map(i=>'<div>• <b>'+i.qty+'x</b> '+i.item_name+'</div>').join("")+'</div>'+rateHtml+failHtml+(btns?'<div class="action-row" style="flex-wrap:wrap;">'+btns+'</div>':'')+'</div>';
  }).join(""):'<div style="text-align:center;padding:40px;color:#64748b;">No matching orders found.</div>';
}

async function setStatus(id,st){const patch={order_status:st};if(st==="DELIVERED"||st==="COMPLETED")patch.completed_at=new Date().toISOString();await db.from("orders").update(patch).eq("order_id",id);toast("Updated to "+st);loadOrders();}
function openPin(id,num,pin){pinTarget={id,pin:pin.trim().toUpperCase()};document.getElementById("pinModalSub").textContent="PIN for Order "+num;document.getElementById("pinInput").value="";document.getElementById("pinModal").classList.remove("hidden");}
function closePin(){document.getElementById("pinModal").classList.add("hidden");}
async function submitPin(){const val=document.getElementById("pinInput").value.trim().toUpperCase();if(pinTarget.pin&&val!==pinTarget.pin)return toast("Incorrect PIN",true);await setStatus(pinTarget.id,"DELIVERED");closePin();}

function wireEvents(){
  document.getElementById("loginBtn").onclick=handleLogin;document.getElementById("logoutBtn").onclick=()=>{store.removeItem("agizapap_user");location.reload();};
  document.getElementById("fltACTIVE").onclick=()=>setFilter("ACTIVE");document.getElementById("fltUNPAID").onclick=()=>setFilter("UNPAID");document.getElementById("fltDELIVERED").onclick=()=>setFilter("DELIVERED");
  const sInp=document.getElementById("orderStartDate"),eInp=document.getElementById("orderEndDate"),clrBtn=document.getElementById("clearDateBtn");
  const applyBounds=()=>{const today=eatDateStr();sInp.max=eInp.value&&eInp.value<today?eInp.value:today;eInp.max=today;eInp.min=sInp.value||"";};
  const syncDates=()=>{const today=eatDateStr();if(sInp.value&&sInp.value>today)sInp.value=today;if(eInp.value&&eInp.value>today)eInp.value=today;if(sInp.value&&eInp.value&&sInp.value>eInp.value)sInp.value=startDate||eInp.value;startDate=sInp.value;endDate=eInp.value;applyBounds();clrBtn.textContent=startDate||endDate?"All":"Today";loadOrders();};
  sInp.value=startDate;eInp.value=endDate;applyBounds();sInp.onchange=syncDates;eInp.onchange=syncDates;
  clrBtn.onclick=()=>{const h=Boolean(startDate||endDate),t=eatDateStr();sInp.value=h?"":t;eInp.value=h?"":t;syncDates();};
  document.getElementById("cancelPinBtn").onclick=closePin;document.getElementById("submitPinBtn").onclick=submitPin;
  const saved=store.getItem("agizapap_user");if(saved){user=JSON.parse(saved);startApp();}
}

const sbScript=document.createElement("script");
sbScript.src="https://"+"cdn.jsdelivr.net"+"/npm/@supabase/supabase-js@2";
sbScript.onload=()=>{db=window.supabase.createClient(SUPA_URL,SUPA_KEY);wireEvents();};
document.head.appendChild(sbScript);
