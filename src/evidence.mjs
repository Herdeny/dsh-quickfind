// Evidence gate for common, two-part queries. Vector similarity proposes; visible text decides.
const targets={
 account:/帐号|账号|账[户戶号號]|使用者|用户(?!界面|体验|反馈|协议)|使用者帳號|\b(?:user accounts?|accounts?|users?|login credentials?)\b/iu,
 password:/密码|密[碼码]|口令|\b(?:passwords?|passphrases?)\b/iu,
 session:/会话|對話|对话|聊天记录|\b(?:sessions?|conversations?|transcripts?|chats?)\b/iu,
 file:/文件|附件|檔案|\b(?:files?|attachments?|documents?)\b/iu,
 plugin:/插件|外掛|扩展|\b(?:plugins?|extensions?|add-ons?)\b/iu,
 repository:/仓库|倉庫|代码库|\b(?:repos?|repositories|repository)\b/iu,
 apiKey:/api\s*key|密钥|金鑰|访问令牌|\b(?:api tokens?|access tokens?)\b/iu,
}
const commands={
 create:/创[建立]|創[建立]|新建|新增|添加|注册|註冊|开[通户]|開[通戶]|建(?:个|一[个個])|\b(?:creat(?:e|es|ed|ing)|add(?:s|ed|ing)?|register(?:s|ed|ing)?|sign\s*up|provision(?:s|ed|ing)?|make)\b/iu,
 delete:/删除|刪除|移除|注销|註銷|\b(?:delet(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|unregister)\b/iu,
 reset:/重[置设設]|找回|忘[了记記]|\b(?:reset|recover|forgot(?:ten)?)\b/iu,
 change:/修改|改[掉成名]|更改|变更|切换|切換|\b(?:change|rename|switch|replac(?:e|ing))\b/iu,
 install:/安装|安裝|装上|\binstall(?:s|ed|ing)?\b/iu,
 uninstall:/卸载|卸載|\buninstall(?:s|ed|ing)?\b/iu,
 export:/导出|匯出|导走|备份|備份|\b(?:export|backup|back up)\b/iu,
}
const inferred={
 'create:account':/\b(?:useradd|adduser|New-LocalUser)\b|create\s+user/iu,
 'delete:account':/\b(?:userdel|deluser|Remove-LocalUser)\b|drop\s+user/iu,
 'reset:password':/\b(?:passwd|reset-password)\b/iu,
 'create:repository':/\b(?:git\s+init|gh\s+repo\s+create)\b/iu,
}
export function actionFocus(query){
 // Specific targets before visually contained ones, e.g. reset API key vs account.
 const object=['apiKey','password','account','session','plugin','repository','file'].find(key=>targets[key].test(query))
 const action=['uninstall','reset','delete','export','install','create','change'].find(key=>commands[key].test(query))
 if(!object||!action)return null
 // These are incompatible verb/object pairs, not task intents.
 if((action==='install'||action==='uninstall')&&object!=='plugin')return null
 return {action,object}
}
export function actionEvidence(text,focus){
 if(!focus)return null
 const f=inferred[focus.action+':'+focus.object]
 let indirect=null
 for(const segment of text.split(/[。！？!?；;\r\n]+|后(?:可|再|面)|(?:之|以)后|然后|随后|再(?=去|来|配置|创建|新建)|\b(?:and then|afterwards|then)\b/iu)){
  const object=segment.match(targets[focus.object])
  const action=segment.match(commands[focus.action])
  if(action&&object&&Math.abs(action.index-object.index)<=30){
   const begin=Math.min(action.index,object.index),end=Math.max(action.index+action[0].length,object.index+object[0].length)
   return {needle:segment.slice(begin,end),score:196}
  }
  if(f&&!indirect){const hint=segment.match(f);if(hint)indirect={needle:hint[0],score:185}}
 }
 return indirect
}
export const greetingOnly=text=>/^(?:你好(?:呀)?|您好(?:呀)?|嗨|hey|hello|hi|大家好|早上好(?:呀)?|欢迎回来)[\s，,。.!！?？~～]*(?:(?:请问)?(?:有(?:什么|啥)可以帮(?:你|您)(?:的吗)?|需要(?:我|帮忙)|我是(?:运行在|你的|一名|一个)|我可以帮(?:你|您)|很高兴(?:认识|见到)(?:你|您)).*)?$/isu.test(text.trim())
