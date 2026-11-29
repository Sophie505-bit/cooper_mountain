import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
let html=read('dist/index.html');
const data=(file,type)=>'data:'+type+';base64,'+readFileSync(new URL('public'+file,root)).toString('base64');
const inlineArt=text=>text.replaceAll('/art/hall.png',data('/art/hall.png','image/png')).replaceAll('/art/icons.svg#','#');
html=inlineArt(html).replace(/<body>/,'<body>'+read('public/art/icons.svg').replace('<svg ','<svg style="position:absolute;width:0;height:0;overflow:hidden" '));
html=html.replace(/<link[^>]*href="([^"]+\.css)"[^>]*>/g,(_,url)=>'<style>'+inlineArt(read('dist/'+url.replace(/^\//,'')))+'</style>');
html=html.replace(/<script[^>]*src="([^"]+\.js)"[^>]*><\/script>/g,(_,url)=>'<script type="module">'+inlineArt(read('dist/'+url.replace(/^\//,''))).replace(/<\/script/gi,'<\\/script')+'</script>');
writeFileSync(new URL('dist/index.html',root),html);
mkdirSync(new URL('docs/',root),{recursive:true});
writeFileSync(new URL('docs/index.html',root),html);

