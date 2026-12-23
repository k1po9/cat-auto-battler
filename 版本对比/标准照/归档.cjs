// 在此目录运行 node 归档.cjs。只补缺失原图，已有原图不覆盖。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')
const root='../../',db=root+'docs/assets/cats/',credits=read(db+'README.md').split(/\r?\n/)
const cats=JSON.parse(read(root+'game/data/formal/catalog.json')).cats
const art=JSON.parse(read(root+'game/art/presentation.json')).cats
// 储备角色仅登记在标准照档案，不写入招募池
if(!cats.some(c=>c.id==='calico'))cats.push({id:'calico',name:'三花猫'})
assert.equal(art.calico.artId,'03')
const choices={
calico:['calico_female_face','规范指定 · 储备','金绿色眼睛和黑橘分区、白鼻梁。原照只见脸，耳尖、肩背和尾巴按角色规范。','../../art/角色/03_三花猫.md','../../art/角色单图/03_三花猫/fullBody.png','甲稿造型与动画通过 · 储备'],
lihua:['brown_tabby_fullbody','规范指定','贴身棕灰短毛、额纹和颊纹。照片为家猫花纹参考，不作血统认定。'],
orange:['orange_tabby_full_body','规范指定','短毛浅橘、尾环和腹侧条纹。角色改为坐姿。'],
american:['american_shorthair_brown_classic_tabby_profile','旧稿参考组','侧脸鼻梁转折、下巴和眼睑。照片是棕虎斑，角色保留银底腰旋纹。','../美国短毛猫/静态初选/参考.png'],
russian:['russian_blue_pavel_portrait','按定稿补选','银灰短毛、宽耳根和楔形脸。角色加强了绿色虹膜。','../俄罗斯蓝猫/静态初选/设计说明.md'],
siamese:['siamese_seal_point_fullbody','规范指定','海豹重点色、蓝眼和大耳。角色去掉项圈，改为站姿。'],
bengal:['bengal_stella_spotted_rosetted_side','规范指定','横向排列的玫瑰斑和环尾。游戏里减少斑纹数量。'],
sphynx:['mr_sphynx_cat_sitting','按定稿补选','看无毛皮肤、宽耳和坐姿。墨紫肤色、金眼和收腹比例来自游戏设计。','../斯芬克斯猫/三稿静态/设计说明.md'],
fold:['scottish_fold_sofia_face','规范指定','看向前下折的耳尖和圆脸。照片遮住口鼻，角色保留铜金眼与端坐姿势。'],
british:['british_shorthair_blue_female_2022','旧稿参考组','蓝灰密毛、小立耳、铜金眼和宽颊。沿用二稿乙歪头表情。','../英国短毛猫/品种参考.jpg','../../art/角色单图/06_英国短毛猫/fullBody.png','二稿乙 · 动画通过 · 已正式接入'],
siberian:['siberian_red_tabby_show_portrait','首稿直接输入','宽颊、厚围脖和圆掌。原照为红虎斑，甲稿 A 降饱和为蜂蜜灰金，眼睛改为橄榄金。','../西伯利亚猫/首稿/四款原画.txt','../../art/角色单图/20_西伯利亚猫/fullBody.png','蜂蜜灰金 · 已正式接入'],
tuxedo:['tuxedo_portrait','首稿直接输入','保留细白鼻线、白口罩、白胸和黑帽。甲稿采用黄绿圆眼。照片未拍全四肢和尾巴。','../奶牛猫/首稿/四款原画.txt','../../art/角色单图/05_奶牛猫/fullBody.png','甲稿 · 已正式接入'],
norwegian:['norwegian_forest_face_profile','首稿直接输入','对照高耳、直鼻梁与颊纹。甲稿放大杏眼、缩短口鼻，后髋与蓬尾按规范补足。','../挪威森林猫/首稿/四款原画.txt','../../art/角色单图/18_挪威森林猫/fullBody.png','甲稿 · 已正式接入']
}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const seen=new Set()
fs.mkdirSync('原图',{recursive:true})
const rows=cats.map(({id,name})=>{
 const aid=art[id].artId,stem=aid+'_'+name
 const [file,basis,notes,evidence=root+'art/角色/'+stem+'.md',design=root+'art/角色单图/'+stem+'/fullBody.png',status=art[id].motion?'已正式接入':'待重构 · 展示现有立绘']=choices[id]
 const lines=credits.filter(l=>l.startsWith('| [')&&l.includes('/'+file+'.jpg]'))
 assert.equal(lines.length,1,file)
 const [local,title,author,lic]=lines[0].split(' | ').map(x=>x.trim())
 const parse=s=>s.match(/\[(.+?)\]\(<(.+?)>\)/)
 const origin=db+parse(local)[2],source=parse(title),license=parse(lic)
 const photo='原图/'+stem+'.jpg',bytes=fs.readFileSync(origin),sha256=hash(bytes)
 assert(!seen.has(sha256));seen.add(sha256)
 assert(fs.existsSync(evidence)&&fs.existsSync(design),name)
 if(!fs.existsSync(photo))fs.copyFileSync(origin,photo,fs.constants.COPYFILE_EXCL)
 assert.equal(hash(fs.readFileSync(photo)),sha256,'原图与来源不一致，请先核对历史版本')
 return {id,name,photo,sha256,origin,title:source[1],url:source[2],author,license:license?.[1]||lic.replace(/ *\|$/,''),licenseUrl:license?.[2]||null,basis,evidence,notes,design,status}
})
assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
assert.equal(fs.readdirSync('原图').length,rows.length)
fs.writeFileSync('标准照.json',JSON.stringify(rows,null,2)+'\n')
console.log(rows.map(r=>[r.id,r.license,r.status].join(' ')).join('\n'))
