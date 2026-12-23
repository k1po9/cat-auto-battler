const fs=require('node:fs'),{pathToFileURL}=require('node:url'),{chromium}=require('../../game/node_modules/playwright-core'),assert=require('node:assert/strict')
process.chdir(__dirname)
const rows=JSON.parse(fs.readFileSync('标准照.json','utf8'))
const fmt=(url,t)=>url?'['+t+'](<'+url+'>)':t
const md=`# 首发与储备角色标准照

[离线逐只对照](标准照对照.html) · [全部原图](原图/) · [机器可读清单](标准照.json) · [后续角色流程](../后续角色重构提示词.md)

每只猫只指定一张当前标准照。保留仓库原图的字节、比例、作者及来源，展示页采用等比预览。原图只在本地归档，未加入游戏包。后续若用于游戏，请按每张照片的来源和许可核对署名、许可链接、修改说明及相同方式共享等适用条件。

“首稿直接输入”有生成记录。“规范指定”指美术规范明确写到这张照片。“旧稿参考组”从当时的多图参考板中选一张。“按定稿补选”是本次回溯匹配。后三者均不推断为历史生成时的唯一图片输入。“预选”仅供下一次重构，届时先重新打开核对。角色状态以清单生成时为准。

|角色与本地原图|对应造型|选片依据|重点与差异|来源、署名与许可|
|---|---|---|---|---|
`+rows.map(r=>'|'+[fmt(r.photo,r.name),fmt(r.design,r.status),fmt(r.evidence,r.basis),r.notes,fmt(r.url,r.title)+' · '+r.author+' · '+fmt(r.licenseUrl,r.license)].join('|')+'|').join('\n')+`

## 更新方法

1. 先查看原图并核对品种、毛色、来源和许可。已有角色沿用清单中的照片。只有明确更换标准照时，才把旧照和清单留在对应历史版本，原图目录仍只保留一个当前版本。
2. 新角色先归档照片，登记角色 ID、原图、出处、作者、许可、选片原因和校验值，再开始生成。保留原提示词和实际图像输入路径。角色建模使用标准照，画风参照橘猫、狸花猫。
3. 本次清单可在本目录运行 node 归档.cjs 从项目照片库复核。该脚本按当前名册与已有立绘生成，新增或改选时同步更新选片映射、立绘路径及审核状态。运行 node 生成对照.cjs 重建本说明与对照页。修改说明文字时同步修改脚本模板。
4. 人工审核时在回复及独立页面中都展示标准照与当轮角色，附原图和来源。造型选择与动画通过独立记录。
`
fs.writeFileSync('README.md',md)
;(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true})
try{const p=await browser.newPage({viewport:{width:1260,height:940}})
for(const r of rows)for(const field of ['photo','design']){
const src='data:image/'+(field==='photo'?'jpeg':'png')+';base64,'+fs.readFileSync(r[field]).toString('base64')
r[field+'Thumb']=await p.evaluate(async({src,field})=>{const img=new Image;img.src=src;await img.decode()
const c=document.createElement('canvas'),k=Math.min(1,1000/Math.max(img.width,img.height));c.width=Math.round(img.width*k);c.height=Math.round(img.height*k)
const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(img,0,0,c.width,c.height);return c.toDataURL(field==='photo'?'image/jpeg':'image/png',.92)},{src,field})
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>猫咪标准照 · 逐只核对</title>
<style>*{box-sizing:border-box}body{margin:0 auto;padding:20px;max-width:1200px;background:#f6f2eb;color:#362f35;font:16px/1.65 "Microsoft YaHei",sans-serif}h1,h2,p{margin:5px 0}h1{font-size:26px}nav{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}button{background:white;font:inherit;border:1px solid #ded4c3;border-radius:10px;padding:5px 12px;cursor:pointer;color:inherit}button.on{background:#385950;color:white}main{background:#fffdf9;border-radius:18px;padding:20px}section,header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}figure{margin:0;width:49%;text-align:center}img{width:100%;height:min(45vh,470px);object-fit:contain}a{color:#216251}span,small{color:#935126}footer{border-top:1px solid #dccfbc;margin-top:12px;padding-top:12px;font-size:14px}section{flex-wrap:nowrap}figcaption{font-weight:bold;margin:8px 0} @media(max-width:650px){body,main{padding:10px}body{font-size:14px}img{height:48vw}button{padding:4px 6px}figure{width:48%}}</style>
<header><h1>猫咪标准照</h1><a href="原图/">原图目录</a></header><nav></nav><main></main>
<script>const rows=${JSON.stringify(rows)},nav=document.querySelector('nav'),main=document.querySelector('main')
function show(i){let r=rows[i];location.hash=r.id;[...nav.children].forEach((b,j)=>b.classList.toggle('on',i===j));main.innerHTML='<header><h2>'+r.name+'</h2><span>'+r.status+'</span></header><section><figure><figcaption>真实照片</figcaption><a href="'+r.photo+'"><img alt="标准照" src="'+r.photoThumb+'"></a></figure><figure><figcaption>对应造型</figcaption><a href="'+r.design+'"><img alt="角色" src="'+r.designThumb+'"></a></figure></section><p><small>'+r.basis+'　</small>'+r.notes+'</p><footer><div><a href="'+r.url+'">'+r.title+'</a> · '+r.author+' · '+(r.licenseUrl?'<a href="'+r.licenseUrl+'">'+r.license+'</a>':r.license)+'</div><div><a href="'+r.photo+'">本地原图</a>　<a href="'+r.evidence+'">选片记录</a></div></footer>'}
rows.forEach((r,i)=>{let b=document.createElement('button');b.innerText=r.name;b.onclick=()=>show(i);nav.append(b)})
function load(){show(Math.max(0,rows.findIndex(r=>r.id===location.hash.slice(1))))}load();onhashchange=load
</script></html>`
fs.writeFileSync('标准照对照.html',html)
await p.goto(pathToFileURL('标准照对照.html').href)
for(let i=0;i<rows.length;i++){await p.locator('button').nth(i).click();await p.evaluate(()=>Promise.all([...document.images].map(a=>a.decode())));assert.equal(await p.locator('h2').innerText(),rows[i].name)}
await p.setViewportSize({width:390,height:820});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390))
const overview=await p.evaluate(async()=>{let c=document.createElement('canvas');c.width=1296;c.height=Math.ceil(rows.length/3)*288;let g=c.getContext('2d');g.fillStyle='#ebe6de';g.fillRect(0,0,c.width,c.height)
for(let [i,r] of rows.entries()){let x=i%3*432,y=Math.floor(i/3)*288;g.fillStyle='#fffcf6';g.fillRect(x+3,y+3,426,282);g.fillStyle='#3e3537';g.font='bold 20px Microsoft YaHei';g.fillText(r.name,x+15,y+31);g.font='14px Microsoft YaHei';g.fillStyle='#7d5a45';g.fillText('左 · 真实照片　右 · 对应造型',x+224,y+31)
for(let j=0;j<2;j++){let a=new Image;a.src=j?r.designThumb:r.photoThumb;await a.decode();let k=Math.min(199/a.width,187/a.height);g.drawImage(a,x+112+j*208-a.width*k/2,y+138-a.height*k/2,a.width*k,a.height*k)}
g.fillStyle='#42665f';g.font='bold 14px Microsoft YaHei';g.fillText(r.status,x+15,y+252);g.font='12px Microsoft YaHei';g.fillStyle='#60544c';g.fillText(r.author+' · '+r.license,x+15,y+274,400)}
return c.toDataURL('image/jpeg',.94)})
fs.writeFileSync('全员对照.jpg',Buffer.from(overview.split(',')[1],'base64'));console.log(rows.length+' 组图片与切换通过')
}finally{await browser.close()}})()
