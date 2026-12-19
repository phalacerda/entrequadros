// Adaptador de teste local. Só permite a origem efêmera do laboratório.
const { chromium } = require('playwright');
const readline = require('node:readline');
(async () => {
 const [base,width,height]=process.argv.slice(2),origin=new URL(base);
 if(origin.protocol!=='http:'||origin.hostname!=='127.0.0.1')throw Error('Origem de teste inválida');
 const browser=await chromium.launch({executablePath:process.env.EQ_TEST_CHROMIUM||undefined}),context=await browser.newContext({
   viewport:{width:Number(width),height:Number(height)},hasTouch:Number(width)<700
 });
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin.origin?route.continue():route.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const keys={space:'Space',Return:'Enter'};
 const commands={
   go:async(path)=>page.goto(base+path).then(()=>true),
   outerButton:(name)=>page.getByRole('button',{name,exact:true}).click(),
   js:async(expr)=>page.evaluate(expr),
   text:async(text)=>page.keyboard.insertText(text),
   media:async(options)=>page.emulateMedia(options),
   key:async(key)=>page.keyboard.press(keys[key]||key),
   tap:async(selector)=>page.frameLocator('iframe').locator(selector).tap(),
   png:async(path)=>page.screenshot({path}).then(()=>true),
   errors:()=>errors,end:()=>true
 };
 process.stdout.write(JSON.stringify({version:browser.version()})+'\n');
 try { for await (const line of readline.createInterface({input:process.stdin})) {
   const [cmd,arg]=JSON.parse(line);
   try {const val=await commands[cmd](arg);process.stdout.write(JSON.stringify({val:val??null})+'\n');}
   catch(e){process.stdout.write(JSON.stringify({error:String(e)})+'\n');}
   if(cmd==='end')break;
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
