import {test} from "node:test";
import assert from "node:assert/strict";
import {download,driveUrl,parseLinks,fileName} from "../DriveVideo/core.mjs";

const file={id:"sample_video_001"};
const link="https://drive.google.com/file/d/"+file.id+"/view";

test("Giữ resourcekey và gộp link theo ID",()=>{
  const {files,invalid,repeats}=parseLinks(link+", https://drive.google.com/open?id="+file.id+"&resourcekey=0_test");
  assert.equal(files.length,1);
  assert.equal(invalid,0);
  assert.equal(repeats,1);
  assert.equal(new URL(driveUrl(files[0],true)).searchParams.get("resourcekey"),"0_test");
});
test("Giữ số phiên Google cho cả link xem và tải, kể cả số 0",()=>{
  for (const account of ["0","1","2"]) {
    const path=link.replace("/file/d/","/file/u/"+account+"/d/");
    const parsed=parseLinks(link+" "+path+" "+link+"?authuser="+account);
    assert.equal(parsed.conflict,false);
    assert.equal(parsed.repeats,2);
    for (const download of [false,true]) {
      assert.equal(new URL(driveUrl(parsed.files[0],download)).searchParams.get("authuser"),account);
    }
  }
  assert.equal(driveUrl(parseLinks(link).files[0]),link);
});
test("Yêu cầu chọn tài khoản khi một tệp có nhiều số phiên",()=>{
  const links=link+"?authuser=0 "+link+"?authuser=1";
  assert.equal(parseLinks(links).conflict,true);
  assert.equal(parseLinks(link.replace("/file/d/","/file/u/1/d/")+"?authuser=2").conflict,true);
  const selected=parseLinks(links,"0");
  assert.equal(selected.conflict,false);
  assert.equal(selected.files[0].account,"0");
  assert.equal(parseLinks(link+"?authuser=bad").invalid,1);
});
test("Loại tên miền giả, thư mục, URL có thông tin đăng nhập và nội dung tùy ý",()=>{
  const parsed=parseLinks(["https://drive.google.com.evil.test/file/d/sample_video_001/view",
    "https://drive.google.com/drive/folders/sample_video_001","https://example@drive.google.com/file/d/sample_video_001/view","x=y"].join("\n"));
  assert.equal(parsed.invalid,4);
  assert.equal(parsed.files.length,0);
});
test("Tên tệp Unicode và tên thiết bị Windows",()=>{
  assert.equal(fileName("attachment; filename*=UTF-8''B%C3%A0i%201.mp4",file.id,"video/mp4"),"Bài 1.mp4");
  assert.equal(fileName("attachment; filename=CON.mp4",file.id,"video/mp4"),"_CON.mp4");
  assert.doesNotMatch(fileName('attachment; filename="../../app.exe"',file.id,"video/mp4"),/[/\\]|\.exe$/);
});
function simulate(t, length=200, body=new Uint8Array(200)) {
  const state={abort:0,commit:0,removed:0,opened:0};
  const directory={
    async getFileHandle(name,options) {
      if (!options) throw new DOMException("Missing","NotFoundError");
      state.opened++;
      return {
        async getFile(){return {size:0}},
        async createWritable(){return {
          async write(){},async abort(){state.abort++},async close(){state.commit++}
        }}
      };
    },
    async removeEntry(){state.removed++}
  };
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(options.credentials,"include");
    const r=new Response(body,{headers:{"content-type":"video/mp4","content-length":String(length)}});
    Object.defineProperty(r,"url",{value:url});
    return r;
  });
  return {directory,state};
}
test("Dừng sau khi ghi một phần sẽ hủy dữ liệu và dọn tệp rỗng",async t=>{
  const {directory,state}=simulate(t);
  const c=new AbortController();
  await assert.rejects(download(file,directory,c.signal,()=>c.abort()),{name:"AbortError"});
  assert.deepEqual(state,{abort:1,commit:0,removed:1,opened:1});
});
test("Tải thiếu dữ liệu không được báo hoàn tất",async t=>{
  const {directory,state}=simulate(t,5000);
  await assert.rejects(download(file,directory,new AbortController().signal,()=>{}),/chưa đủ/);
  assert.equal(state.commit,0);
  assert.equal(state.removed,1);
});
test("Từ chối HTML được gắn nhãn video",async t=>{
  const {directory,state}=simulate(t,200,"<!DOCTYPE html><html>login</html>");
  await assert.rejects(download(file,directory,new AbortController().signal,()=>{}),/không phải video/);
  assert.equal(state.opened,0);
});
test("Dòng dữ liệu đủ độ dài được lưu",async t=>{
  const {directory,state}=simulate(t);
  const result=await download(file,directory,new AbortController().signal,()=>{});
  assert.equal(result.size,200);
  assert.equal(state.commit,1);
});
test("Phân biệt đăng nhập, quyền, link sai và hạn mức trước khi tạo tệp",async t=>{
  // calls=2 for insufficientFilePermissions: code retries via stream fallback (get_video_info)
  for (const [status,reason,expected,calls=1] of [
    [401,null,/đăng nhập/],[404,null,/Không tìm thấy/],[429,null,/giới hạn/],
    [403,"insufficientFilePermissions",/quyền xem/,2],[403,"downloadQuotaExceeded",/giới hạn/],
    [403,"unknown",/403/],[403,null,/403/]
  ]) {
    const fetch=t.mock.method(globalThis,"fetch",async()=>reason
      ? Response.json({error:{errors:[{reason}]}},{status})
      : new Response("Error",{status}));
    await assert.rejects(download(file,null,new AbortController().signal,()=>{}),expected);
    assert.equal(fetch.mock.callCount(),calls);
    fetch.mock.restore();
  }
});
