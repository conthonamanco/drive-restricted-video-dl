import {parseLinks,driveUrl,download,bytes,Notice,Warning,limit} from "./core.mjs";
const $=id=>document.getElementById(id);
let folder, active, rows=[], valid=false;

function message(text,error=false) {
  $("message").textContent=text;
  $("message").classList.toggle("error",error);
}
function controls() {
  const busy=Boolean(active);
  for (const id of ["links","choose","jobs","clear","account"]) $(id).disabled=busy;
  $("stop").hidden=!busy;
  $("start").hidden=busy;
  $("start").disabled=!valid || !rows.some(row=>["ready","stopped","failed"].includes(row.status));
  $("summary").textContent=rows.length
    ? rows.filter(r=>r.status==="done").length+" / "+rows.length+" hoàn tất"+(busy?"  ·  Đang tải":"")
    : "Chưa có video";
  $("empty").hidden=rows.length>0;
  for (const b of $("list").querySelectorAll("button")) b.disabled=busy || !valid;
}
function element(parent,tag,cls,text="") {
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  parent.append(el);
  return el;
}
function makeRow(file) {
  const root=document.createElement("div");
  const number=element(root,"span","number");
  const title=element(root,"div","title");
  if (file.account) element(title,"small","", "Tài khoản "+file.account);
  const link=element(title,"a","link",file.id+" ↗");
  link.href=driveUrl(file);
  link.target="_blank";
  link.rel="noreferrer";
  const detail=element(title,"p","detail");
  const meter=element(root,"div","meter");
  const bar=element(meter,"progress","");
  bar.max=1; bar.value=0; bar.setAttribute("aria-label","Tiến độ "+file.id);
  const info=element(meter,"p","size","—");
  const state=element(root,"div","state");
  const row={file,root,number,detail,link,bar,info,state};
  change(row,"ready","Sẵn sàng","Tệp gốc trên Drive");
  return row;
}
function change(row,status,label,detail) {
  row.status=status;
  row.root.className="row "+status;
  row.state.textContent=label;
  row.detail.textContent=detail;
  if (status==="warn" || status==="failed" || status==="stopped") {
    const confirm=status==="warn";
    row.state.textContent="";
    const button=element(row.state,"button","",confirm?"Xác nhận…":"Thử lại");
    button.disabled=Boolean(active);
    button.onclick=()=>{
      if (confirm && !window.confirm("Drive không thể quét vi-rút cho tệp lớn này. Chỉ tiếp tục nếu bạn tin tưởng nguồn.\n\nTải tệp "+row.file.id+"?")) return;
      run([row],confirm?row.approval:null);
    };
  }
}
function parse() {
  const {files,invalid,repeats,conflict}=parseLinks($("links").value,$("account").value);
  const prior=new Map(rows.map(r=>[r.file.id+"/"+r.file.key,r]));
  rows=files.slice(0,limit).map((file,i)=>{
    const old=prior.get(file.id+"/"+file.key);
    const row=old && (old.status==="done" || old.file.account===file.account) ? old : makeRow(file);
    row.number.textContent=i+1;
    return row;
  });
  $("list").replaceChildren(...rows.map(r=>r.root));
  $("count").textContent=files.length+" / "+limit+" link";
  valid=files.length>0 && files.length<=limit && !invalid && !conflict;
  $("hint").textContent=files.length>limit?"Tối đa 50 video mỗi lần. Hãy chia nhỏ danh sách."
    :conflict?"Cùng một tệp có nhiều số tài khoản. Chọn một tài khoản ở trên hoặc sửa link."
    :invalid?invalid+" mục không hợp lệ. Dùng link tệp Drive với số tài khoản hoặc chọn tài khoản ở trên. Không dán cookie."
    :repeats?"Đã gộp "+repeats+" link trùng.":"Có thể dán nhiều link cùng lúc. Link trùng sẽ được gộp.";
  $("hint").classList.toggle("error",!!invalid||conflict||files.length>limit);
  controls();
}
async function choose() {
  if (!window.showDirectoryPicker) {
    message("Hãy mở tiện ích bằng Chrome hoặc Edge trên máy tính.",true); return false;
  }
  try {
    const selected=await window.showDirectoryPicker({mode:"readwrite",id:"drive-video"});
    folder=selected;
    $("where").textContent=folder.name || "Thư mục đã chọn";
    message("Giữ tab này mở trong khi tải video.");
    return true;
  } catch (err) {
    if (err.name!=="AbortError") message("Chưa có quyền ghi. Hãy chọn một thư mục khác.",true);
    return false;
  }
}
async function transfer(row,signal,approval) {
  change(row,"busy","Đang kết nối","Đang kiểm tra tệp trên Drive…");
  row.approval=null;
  row.bar.value=0;
  row.info.textContent="—";
  let tick=0, start;
  try {
    const result=await download(row.file,folder,signal,(name,n,total)=>{
      const now=performance.now();
      if (!start) start=now;
      if (tick && now-tick<200) return;
      tick=now;
      row.link.textContent=name;
      row.link.title=name;
      row.state.textContent=total ? Math.min(99,Math.floor(100*n/total))+"%" : "Đang tải";
      row.bar.value=total?Math.min(n/total,0.99):0;
      row.info.textContent=bytes(n)+(total?" / "+bytes(total):"");
      const speed=n*1000/Math.max(1,now-start);
      row.detail.textContent=now-start>1000 ? bytes(speed)+"/s"+(total?" · Còn khoảng "+Math.ceil(Math.max(0,total-n)/speed)+" giây":"") : "Đang lưu video…";
    },approval);
    row.link.textContent=result.name;
    row.bar.value=1;
    row.info.textContent=bytes(result.size);
    change(row,"done","Hoàn tất","Đã lưu vào "+(folder.name || "thư mục đã chọn"));
  } catch (err) {
    row.bar.value=0;
    row.info.textContent="—";
    if (signal.aborted) change(row,"stopped","","Đã dừng");
    else if (err instanceof Warning) {
      row.approval=err.url;
      change(row,"warn","",err.message);
    } else change(row,"failed","",err instanceof Notice?err.message:
      err instanceof DOMException?"Không thể ghi tệp. Kiểm tra thư mục và dung lượng ổ đĩa.":
      "Không kết nối được. Kiểm tra mạng, đăng nhập và quyền tải trên Drive.");
  }
  controls();
}
async function run(items,approval=null) {
  if (active || !items.length) return;
  if (!folder && !await choose()) return;
  const todo=items.slice();
  const controller=new AbortController();
  active=controller;
  $("stop").disabled=false;
  controls();
  message("Giữ tab này mở trong khi tải video.");
  async function worker(){
    while (todo.length && !controller.signal.aborted) await transfer(todo.shift(),controller.signal,approval);
  }
  try {
    await Promise.all(Array.from({length:Number($("jobs").value)},worker));
  } finally {
    active=null;
    controls();
    const wait=rows.filter(r=>r.status==="warn").length;
    const failed=rows.filter(r=>r.status==="failed").length;
    message(controller.signal.aborted?"Đã dừng. Những tệp đã hoàn tất vẫn được giữ lại.":
      (wait||failed)?[failed?failed+" video bị lỗi":"",wait?wait+" video cần xác nhận":""].filter(Boolean).join(" · "):
      rows.every(r=>r.status==="done")?"Đã tải xong danh sách.":"Sẵn sàng tải các video còn lại.",!!failed);
  }
}
for (let i=0;i<10;i++) $("account").add(new Option("Tài khoản "+i,String(i)));
$("account").onchange=()=>{
  const account=$("account").value;
  $("openDrive").href="https://drive.google.com/"+(account?"drive/u/"+account+"/":"");
  parse();
  message("Mở Drive để kiểm tra tài khoản. Các video đã lưu sẽ được giữ lại.");
};
$("links").oninput=parse;
$("choose").onclick=choose;
$("help").onclick=()=>$("guide").showModal();
$("start").onclick=()=>run(rows.filter(r=>["ready","stopped","failed"].includes(r.status)));
$("stop").onclick=()=>{ $("stop").disabled=true; active?.abort(); };
$("clear").onclick=()=>{
  $("links").value="";
  parse(); message("Giữ tab này mở trong khi tải video."); $("links").focus();
};
window.addEventListener("beforeunload",event=>{ if (active) {event.preventDefault(); event.returnValue=true;} });
parse();
