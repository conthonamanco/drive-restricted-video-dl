const {chromium}=require("playwright");
const path=require("node:path");
const fs=require("node:fs");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const ext=path.resolve(__dirname,"../DriveVideo");
(async()=>{
  const ctx=await chromium.launchPersistentContext("",{
    channel:"msedge", headless:true, viewport:{width:1240,height:910},
    args:["--disable-background-networking","--disable-extensions-except="+ext,"--load-extension="+ext]
  });
  try {
    const sw=ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker",{timeout:6000});
    console.log(sw.url());
    const page=await ctx.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",msg=>{if(msg.type()==="error") console.log(msg.text())});
    await page.goto(sw.url().replace("open.js","index.html"));
    await page.waitForTimeout(350);
    await page.screenshot({path:"tmp/empty.png"});
    console.log(await page.evaluate(()=>[typeof showDirectoryPicker,typeof chrome.runtime,document.title]));
    const base="https://drive.google.com/file/d/";
    const ids=["testvideo001","testvideo002","testvideo003","testvideo004","testvideo005"];
    const fixture=process.argv[2] ? fs.readFileSync(process.argv[2]) : Buffer.alloc(32768,5);
    const hash=createHash("sha256").update(fixture).digest("hex");
    const warning=(id,account="")=>`<p class="uc-warning-caption">Cannot scan for viruses</p>
      <form id="download-form" action="https://drive.usercontent.google.com/download" method="get">
        <input type="hidden" name="id" value="${id}">
        <input type="hidden" name="export" value="download">
        <input type="hidden" name="confirm" value="ok">
        ${account ? '<input type="hidden" name="authuser" value="'+account+'">' : ""}
      </form>`;
    const requests=[];
    await ctx.route(/^https:\/\//,async route=>{
      const u=new URL(route.request().url());
      const id=u.searchParams.get("id");
      const account=u.searchParams.get("authuser");
      requests.push([id,account,u.searchParams.has("confirm")]);
      if (account==="1" && id===ids[2]) return route.fulfill({contentType:"text/html",body:warning(id,"0")});
      if (account==="1" && id===ids[3]) return route.fulfill({contentType:"text/html",body:"Download quota exceeded"});
      if (id===ids[2]) return route.fulfill({status:403,body:"No"});
      if (id===ids[3]) return route.fulfill({status:200,contentType:"text/html",body:"<title>Đăng nhập - Google</title>"});
      if (id===ids[4] && !u.searchParams.has("confirm")) return route.fulfill({contentType:"text/html",body:warning(id)});
      if (!ids.includes(id)) return route.abort();
      return route.fulfill({status:200,contentType:"video/mp4",headers:{"content-disposition":'attachment; filename="video.mp4"'},body:fixture});
    });
    await page.evaluate(()=>{
      window.showDirectoryPicker=async()=>navigator.storage.getDirectory();
    });
    await page.fill("#links",base+ids[0]+"/view?authuser=1 "+base+ids[0]+"/view?authuser=0");
    assert.ok(await page.isDisabled("#start"));
    await page.selectOption("#account","0");
    assert.ok(await page.isEnabled("#start"));
    assert.equal(await page.getAttribute("#openDrive","href"),"https://drive.google.com/drive/u/0/");
    await page.fill("#links",[...ids,ids[0]].map(x=>base+x+"/view").join(", "));
    assert.equal(await page.locator(".row").count(),5);
    await page.click("#choose");
    await page.click("#start");
    await page.waitForSelector("#start:visible",{timeout:5000});
    console.log(await page.locator("#list").innerText(),requests.length);
    await page.screenshot({path:"tmp/result.png",fullPage:true});
    assert.equal(await page.locator(".done").count(),2);
    assert.equal(await page.locator(".failed").count(),2);
    assert.equal(await page.locator(".warn").count(),1);
    assert.equal(requests.length,5);
    assert.ok(requests.every(([,account])=>account==="0"));
    assert.match(await page.locator(".failed").first().innerText(),/403/);
    assert.match(await page.locator(".failed").last().innerText(),/đăng nhập lại/);
    await page.selectOption("#account","1");
    assert.equal(await page.locator(".warn").count(),0);
    assert.equal(await page.locator(".done").count(),2);
    await page.click("#start");
    await page.waitForSelector("#start:visible",{timeout:5000});
    assert.equal(requests.length,8);
    assert.match(await page.locator(".failed").first().innerText(),/khác tài khoản/);
    assert.match(await page.locator(".failed").last().innerText(),/giới hạn lượt tải/);
    assert.ok(requests.slice(5).every(([,account,confirmed])=>account==="1" && !confirmed));
    page.once("dialog",dialog=>dialog.accept());
    await page.click(".warn button");
    await page.waitForSelector("#start:visible",{timeout:5000});
    assert.equal(await page.locator(".done").count(),3);
    assert.deepEqual(requests.at(-1),[ids[4],"1",true]);
    const files=await page.evaluate(async()=>{
      const dir=await navigator.storage.getDirectory();
      const list=[];
      for await(const handle of dir.values()) {
        const file=await handle.getFile();
        const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
        list.push([handle.name,file.size,Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("")]);
      }
      return list;
    });
    console.log(files);
    assert.equal(files.length,3);
    assert.ok(files.every(([,n,h])=>n===fixture.length && h===hash));
    await page.click("#clear");
    await page.click("#help");
    await page.click("#guide button",{timeout:2500});
    assert.equal(await page.locator("dialog[open]").count(),0);
    assert.deepEqual(errors,[]);
    console.log("Browser tests passed");
  }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
