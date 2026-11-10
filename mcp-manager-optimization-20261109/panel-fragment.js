    function Panel(props) {
      var t=props.t||function(key){return zh[key]||key}
      var snapPair=useState(null),snap=snapPair[0],setSnap=snapPair[1]
      var tabPair=useState('connected'),tab=tabPair[0],setTab=tabPair[1]
      var errPair=useState(''),error=errPair[0],setError=errPair[1]
      var readErrPair=useState(''),readError=readErrPair[0],setReadError=readErrPair[1]
      var formErrPair=useState(''),formError=formErrPair[0],setFormError=formErrPair[1]
      var busyPair=useState(''),busy=busyPair[0],setBusy=busyPair[1]
      var namePair=useState(''),name=namePair[0],setName=namePair[1]
      var labelPair=useState(''),label=labelPair[0],setLabel=labelPair[1]
      var urlPair=useState(''),url=urlPair[0],setUrl=urlPair[1]
      var headPair=useState(''),headers=headPair[0],setHeaders=headPair[1]
      var commandPair=useState('npx'),command=commandPair[0],setCommand=commandPair[1]
      var argsPair=useState(''),args=argsPair[0],setArgs=argsPair[1]
      var tokenPair=useState(''),token=tokenPair[0],setToken=tokenPair[1]
      var pathPair=useState(''),path=pathPair[0],setPath=pathPair[1]
      var cwdPair=useState(''),cwd=cwdPair[0],setCwd=cwdPair[1]
      var envPair=useState(''),envText=envPair[0],setEnvText=envPair[1]
      var secretPair=useState(false),replaceSecrets=secretPair[0],setReplaceSecrets=secretPair[1]
      var redactPair=useState(false),replaceRedacted=redactPair[0],setReplaceRedacted=redactPair[1]
      var searchPair=useState(''),search=searchPair[0],setSearch=searchPair[1]
      var sheetPair=useState(null),sheet=sheetPair[0],setSheet=sheetPair[1]
      var dialogRef=useRef(null),focusReturn=useRef(null),sheetRef=useRef(null)
      var control=useRef({alive:true,epoch:0,mutation:false,reading:null,action:null})
      var snapRef=useRef(null);snapRef.current=snap;sheetRef.current=sheet
      var canMutate=!!snap&&(!snap.capabilities||snap.capabilities.canPersist!==false)
      function message(e){return e.localKey?t(e.localKey):e.message||t('requestFailed')}
      function adopt(data){
        var next=Object.assign({},snapRef.current||{},data)
        if(!Array.isArray(next.discovered))next.discovered=[]
        if(!Array.isArray(next.sources))next.sources=[]
        if(!Array.isArray(next.scanWarnings))next.scanWarnings=[]
        if(JSON.stringify(next)===JSON.stringify(snapRef.current))return
        snapRef.current=next;setSnap(next)
      }
      function read(manual){
        var c=control.current
        if(c.mutation||c.reading||!c.alive)return
        var controller=new AbortController(),epoch=c.epoch
        c.reading=controller
        if(manual)setBusy('refresh')
        return request('dsh-mcp-manager/snapshot',null,controller.signal).then(function(data){
          if(c.alive&&epoch===c.epoch){adopt(data);setReadError('')}
        }).catch(function(e){if(c.alive&&epoch===c.epoch&&!controller.signal.aborted)setReadError(message(e))}).finally(function(){
          if(c.reading===controller)c.reading=null
          if(c.alive&&manual)setBusy(function(value){return value==='refresh'?'':value})
        })
      }
      function act(body,tag,onSuccess){
        var c=control.current
        if(c.mutation||!c.alive)return
        if(body.action!=='discover'&&!canMutate){setError(t('persistenceUnavailable'));return}
        c.mutation=true;c.epoch++
        if(c.reading){c.reading.abort();c.reading=null}
        var controller=new AbortController(),epoch=c.epoch;c.action=controller
        setBusy(tag);setError('')
        return request('dsh-mcp-manager/action',body,controller.signal).then(function(data){
          if(!c.alive||epoch!==c.epoch)return
          adopt(data)
          if(data.persisted===false){setError(t('persistenceUnavailable'));return}
          if(onSuccess)onSuccess(data)
        }).catch(function(e){if(c.alive&&epoch===c.epoch&&!controller.signal.aborted)setError(message(e))}).finally(function(){
          if(c.action===controller)c.action=null
          c.mutation=false
          if(c.alive){setBusy('');read(false)}
        })
      }
      useEffect(function(){
        var c=control.current;c.alive=true;read(false)
        var timer=setInterval(function(){if(document.visibilityState!=='hidden')read(false)},4000)
        var visibility=function(){if(document.visibilityState==='visible')read(false)}
        document.addEventListener('visibilitychange',visibility)
        return function(){c.alive=false;c.epoch++;if(c.reading)c.reading.abort();if(c.action)c.action.abort();c.reading=null;clearInterval(timer);document.removeEventListener('visibilitychange',visibility)}
      },[])
      useEffect(function(){
        if(!sheet)return
        var root=dialogRef.current
        if(!root)return
        if(!focusReturn.current)focusReturn.current=document.activeElement
        var focusables=function(){return Array.from(root.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled])'))}
        var first=root.querySelector('input:not([disabled]),textarea:not([disabled])')||focusables()[0]
        if(first)first.focus()
        var onKey=function(e){
          if(e.key==='Escape'&&!control.current.mutation){e.preventDefault();closeSheet()}
          if(e.key==='Tab'){
            var list=focusables(),index=list.indexOf(document.activeElement)
            if(!list.length){e.preventDefault();return}
            if(index<0){e.preventDefault();list[e.shiftKey?list.length-1:0].focus()}
            else if(e.shiftKey&&index===0){e.preventDefault();list[list.length-1].focus()}
            else if(!e.shiftKey&&index===list.length-1){e.preventDefault();list[0].focus()}
          }
        }
        document.addEventListener('keydown',onKey)
        return function(){
          document.removeEventListener('keydown',onKey)
          if(!sheetRef.current){var previous=focusReturn.current;focusReturn.current=null;if(previous&&previous.isConnected)previous.focus()}
        }
      },[sheet])
      useEffect(function(){
        function dismiss(e){document.querySelectorAll('.mcp-manager details.mcp-menu[open]').forEach(function(menu){if(!menu.contains(e.target))menu.open=false})}
        function escape(e){if(e.key==='Escape')document.querySelectorAll('.mcp-manager details.mcp-menu[open]').forEach(function(menu){menu.open=false})}
        document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape)
        return function(){document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape)}
      },[])
      function closeSheet(force){
        if(control.current.mutation&&force!==true)return
        setSheet(null);setFormError('');setHeaders('');setToken('');setPath('');setEnvText('');setReplaceSecrets(false);setReplaceRedacted(false)
      }
      function resetForm(){setName('');setLabel('');setUrl('');setHeaders('');setCommand('npx');setArgs('[]');setToken('');setPath('');setCwd('');setEnvText('');setReplaceSecrets(false);setReplaceRedacted(false);setFormError('')}
      function openForm(mode,item,custom){
        resetForm();setError('')
        var preset=item&&(mode==='cloud'?item.cloud:item.local)
        setName(item?item.id:'');setLabel(item?item.name:'')
        setUrl(preset&&preset.url||'');setCommand(preset&&preset.command||'npx')
        setArgs(JSON.stringify(preset&&preset.args||[],null,2))
        setSheet({type:'form',mode:mode,item:item||null,custom:!!custom})
      }
      function openEdit(server){
        resetForm();setError('')
        var hidden=server.redactedFields||[]
        setName(server.serverName);setLabel(server.label||server.serverName)
        setUrl(hidden.includes('url')?'':server.url||'')
        setCommand(hidden.includes('command')?'':server.command||'')
        setArgs(hidden.includes('args')?'':JSON.stringify(server.args||[],null,2))
        setCwd(hidden.includes('cwd')?'':server.cwd||'')
        setSheet({type:'form',mode:server.transport==='stdio'?'local':'cloud',server:server,custom:true})
      }
      function added(){closeSheet(true);resetForm();setSearch('');setTab('connected')}
      function openChoose(item){setError('');setSheet({type:'choose',item:item})}
      function afterChoose(mode){
        var item=sheet&&sheet.item,preset=item&&(mode==='cloud'?item.cloud:item.local)
        if(!preset||busy)return
        if(preset.tokenHeader||preset.envKey||preset.extraArg){openForm(mode,item,false);return}
        connectItem(item,mode,{})
      }
      function connectItem(item,mode,extra){
        extra=extra||{}
        if(isOffered(item,snapRef.current&&snapRef.current.servers)){setError(t('duplicate'));return}
        try{
          if(mode==='cloud'){
            var hs=extra.headers||Object.create(null)
            tokenHeaders(hs,item.cloud.tokenHeader||'Authorization',extra.token)
            act({action:'add',kind:'remote',serverName:item.id,label:item.name,transport:'streamable-http',url:extra.url||item.cloud.url,headers:hs,enabled:true},'add',added)
            return
          }
          var nextArgs=extra.args===undefined?(item.local.args||[]).slice():extra.args
          if(item.local.extraArg&&extra.path)nextArgs=nextArgs.concat([extra.path])
          var env=extra.env||Object.create(null)
          if(item.local.envKey&&extra.token){if(Object.prototype.hasOwnProperty.call(env,item.local.envKey))throw localError('tokenConflict');env[item.local.envKey]=extra.token}
          act({action:'add',kind:'local',serverName:item.id,label:item.name,transport:'stdio',command:extra.command||item.local.command,args:nextArgs,env:env,cwd:extra.cwd||'',enabled:true},'add',added)
        }catch(e){setFormError(message(e))}
      }
      function connectionLocked(key){return !!(sheet&&sheet.server&&(sheet.server.redactedFields||[]).includes(key)&&!replaceRedacted)}
      function submit(e){
        e.preventDefault();setFormError('')
        if(control.current.mutation||!sheet)return
        var n=name.trim(),editing=sheet.server
        if(!/^[A-Za-z0-9_-]{1,32}$/.test(n)){setFormError(t('nameError'));return}
        if(snapRef.current&&snapRef.current.servers.some(function(s){return s.serverName===n&&(!editing||s.id!==editing.id)})){setFormError(t('duplicate'));return}
        try{
          var patch={serverName:n,label:label.trim()||n},secretsAllowed=!editing||replaceSecrets
          if(sheet.mode==='cloud'){
            if(!connectionLocked('url')){var parsed=new URL(url.trim());if(!/^https?:$/.test(parsed.protocol)||/[\u0000-\u0020\u007f]/.test(url.trim()))throw localError('urlError');patch.url=url.trim()}
            if(secretsAllowed)patch.headers=tokenHeaders(parseHeaders(headers),'Authorization',token.trim())
          }else{
            if(!connectionLocked('command')){if(!command.trim())throw localError('commandError');patch.command=command.trim()}
            if(!connectionLocked('args'))patch.args=parseArgs(args)
            if(!connectionLocked('cwd'))patch.cwd=cwd.trim()
            if(secretsAllowed)patch.env=parseEnv(envText)
            if(sheet.item&&sheet.item.local.extraArg&&!path.trim())throw localError('pathError')
          }
          if(editing){
            var record=sheet.mode==='cloud'?patch.headers:patch.env
            var savedKeys=sheet.mode==='cloud'?editing.headerKeys:editing.envKeys
            if(replaceSecrets&&record&&Object.keys(record).length===0&&(savedKeys||[]).length&&!window.confirm(t('clearSecrets')))return
            act({action:'update',id:editing.id,patch:patch},'save',function(){closeSheet(true)})
          }else if(sheet.item&&!sheet.custom){
            // Token assignment belongs to connectItem, so it cannot silently overwrite an explicit key.
            if(sheet.mode==='cloud')connectItem(sheet.item,'cloud',{url:patch.url,headers:patch.headers})
            else connectItem(sheet.item,'local',{command:patch.command,args:patch.args,env:patch.env,token:token.trim(),path:path.trim(),cwd:patch.cwd})
          }else{
            act(Object.assign({action:'add',kind:sheet.mode==='cloud'?'remote':'local',transport:sheet.mode==='cloud'?'streamable-http':'stdio',enabled:true},patch),'add',added)
          }
        }catch(e){setFormError(e.localKey?message(e):sheet.mode==='cloud'?t('urlError'):message(e))}
      }
      function btn(text,fn,options){options=options||{};return h('button',{type:'button',className:'mcp-button'+(options.primary?' mcp-primary':'')+(options.danger?' mcp-danger':''),disabled:!!busy||options.disabled||options.mutation&&!canMutate,onClick:fn},text)}
      function feedback(text,onDismiss){return text?h('div',{className:'mcp-alert mcp-alert-error mcp-feedback',role:'alert'},h('span',null,text),onDismiss?h('button',{type:'button',className:'mcp-icon-button','aria-label':t('closeError'),onClick:onDismiss},'×'):null):null}
      function actionMenu(s){return h('details',{className:'mcp-menu mcp-card-action'},
        h('summary',{'aria-label':t('actions')+' '+(s.label||s.serverName)},h('span',{'aria-hidden':true},'•••')),
        h('div',{className:'mcp-menu-panel'},
          h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;openEdit(s)}},t('edit')),
          h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;act({action:s.enabled?'disable':'enable',id:s.id},s.id)}},s.enabled?t('disable'):t('enable')),
          h('button',{type:'button',className:'mcp-danger',disabled:!!busy||!canMutate,onClick:function(e){e.currentTarget.closest('details').open=false;setError('');setSheet({type:'remove',server:s})}},t('remove'))))}
      function detail(label,value){return value?h('div',{className:'mcp-detail'},h('strong',null,label+': '),h('code',null,value)):null}
      function statusOf(s){var status=s.status==='connected'?'tools_registered':s.status;return ['tools_registered','ready','connecting','error','disabled','idle'].includes(status)?status:'idle'}
      function statusNode(s){var status=statusOf(s);return h('span',{className:'mcp-status mcp-'+status,title:t('statusHint')},h('span',{className:'mcp-dot'}),t(status))}
      function card(s){return h('article',{className:'mcp-card',key:s.id},h('div',{className:'mcp-card-top'},
        h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:s})),
        h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},s.label||s.serverName),
          s.label&&s.label!==s.serverName?h('div',{className:'mcp-id'},s.serverName):null,
          h('div',{className:'mcp-address'},s.transport==='streamable-http'?s.url:[s.command].concat(s.args||[]).join(' ')),
          h('div',{className:'mcp-meta'},statusNode(s),h('span',null,t(s.transport==='stdio'?'local':'remote')),h('span',null,t('tools')+': '+(s.tools||[]).length)),
          s.status==='error'&&s.error?h('div',{className:'mcp-error-text',role:'alert'},s.error):null,
          h('details',{className:'mcp-server-details'},h('summary',null,t('details')),
            detail(t('source'),s.source),detail(t('location'),s.sourcePath),detail(t('cwd'),s.cwd),
            detail(t('envKeys'),(s.envKeys||[]).join(', ')),detail(t('headerKeys'),(s.headerKeys||[]).join(', ')),
            (s.tools||[]).length?h('ul',{className:'mcp-tool-list'},s.tools.map(function(tool){return h('li',{key:tool},h('code',null,tool))})):null)),actionMenu(s)))}
      function offerCard(item){
        var configured=servers.find(function(s){return s.serverName===item.id||s.label===item.name})
        return h('article',{className:'mcp-card',key:item.id},h('div',{className:'mcp-card-top'},
          h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:{serverName:item.id,name:item.name,command:item.local&&item.local.command,args:item.local&&item.local.args}})),
          h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},item.name),h('div',{className:'mcp-card-desc'},t('cloud')===zh.cloud?item.descZh:item.descEn),configured?h('div',{className:'mcp-meta'},statusNode(configured)):null),
          configured?actionMenu(configured):h('button',{type:'button',className:'mcp-icon-button mcp-card-action mcp-import',disabled:!!busy||!canMutate,'aria-label':t('addShort')+' '+item.name,onClick:function(){openChoose(item)}},'+')))
      }
      function discoveredCard(d){
        var badge=d.imported?t('imported'):d.alreadyActive?t('active'):d.disabled?t('originalDisabled'):null
        return h('article',{className:'mcp-card',key:d.key},h('div',{className:'mcp-card-top'},
          h('div',{className:'mcp-card-icon','aria-hidden':true},h(ServerIcon,{server:d})),
          h('div',{className:'mcp-card-body'},h('div',{className:'mcp-card-name'},d.name),
            h('div',{className:'mcp-card-desc'},d.transport==='stdio'?[d.command].concat(d.args||[]).join(' '):d.url),
            h('div',{className:'mcp-meta'},h('span',null,d.source),h('span',null,t(d.transport==='stdio'?'local':'remote'))),
            h('details',{className:'mcp-server-details'},h('summary',null,t('source')),detail(t('location'),d.sourcePath),detail(t('envKeys'),(d.envKeys||[]).join(', ')),detail(t('headerKeys'),(d.headerKeys||[]).join(', ')))),
          badge?h('span',{className:'mcp-badge mcp-card-action'},badge):h('button',{type:'button',className:'mcp-icon-button mcp-card-action mcp-import',disabled:!!busy||!canMutate,'aria-label':t('import')+' '+d.name,onClick:function(){act({action:'import',key:d.key},d.key,added)}},'+')))
      }
      var servers=snap&&snap.servers||[],discovered=snap&&snap.discovered||[],q=search.trim().toLocaleLowerCase()
      function matches(values){return !q||values.some(function(value){return typeof value==='string'&&value.toLocaleLowerCase().indexOf(q)>=0})}
      var cloudOffers=CATALOG.filter(function(item){return item.cloud&&matches([item.name,item.id,item.descZh,item.descEn])})
      var localOffers=CATALOG.filter(function(item){return item.local&&matches([item.name,item.id,item.descZh,item.descEn])})
      var filteredDiscovered=discovered.filter(function(d){return matches([d.name,d.source,d.url,d.command,d.sourcePath].concat(d.args||[]))})
      var filteredServers=servers.filter(function(s){return matches([s.label,s.serverName,s.url,s.command,s.source,s.sourcePath].concat(s.args||[]))})
      function empty(text,hint,actions){return h('div',{className:'mcp-empty'},h('div',null,text),hint?h('p',{className:'mcp-hint'},hint):null,actions?h('div',{className:'mcp-empty-actions'},actions):null)}
      function section(title,hint,nodes){return h('section',{className:'mcp-section'},h('div',{className:'mcp-section-head'},h('div',null,h('h2',null,title),hint?h('p',{className:'mcp-hint'},hint):null)),h('div',{className:'mcp-list'},nodes))}
      var publicView=h('div',null,
        section(t('cloud'),t('offerCloudHint'),cloudOffers.length?cloudOffers.map(offerCard):empty(t('noResults'))),
        section(t('localMode'),t('offerLocalHint'),localOffers.length?localOffers.map(offerCard):empty(t('noResults'))),
        section(t('scanResultsTitle'),snap&&snap.scannedAt?t('lastScan')+': '+new Date(snap.scannedAt).toLocaleString():null,
          !snap||!snap.scannedAt?empty(t('neverScanned')):!discovered.length?empty(t('notFound')):!filteredDiscovered.length?empty(t('noResults')):filteredDiscovered.map(discoveredCard)))
      var connectedView=!servers.length?empty(t('configuredEmpty'),t('configuredEmptyHint'),[
        btn(t('addShort'),function(){resetForm();setError('');setSheet({type:'choose-custom'})},{primary:true,mutation:true}),
        btn(t('browseTemplates'),function(){setTab('public')})
      ]):!filteredServers.length?empty(t('noResults')):h('section',{className:'mcp-section'},h('p',{className:'mcp-hint'},t('statusHint')),h('div',{className:'mcp-list'},filteredServers.map(card)))
      function changeTab(e){
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
        e.preventDefault()
        var next=e.key==='Home'?'connected':e.key==='End'?'public':tab==='public'?'connected':'public'
        setTab(next);var button=e.currentTarget.parentElement.querySelector('#mcp-tab-'+next);if(button)button.focus()
      }
      var modal=null
      if(sheet){
        var title=sheet.type==='remove'?t('removeTitle'):sheet.type==='form'?(sheet.server?t('editTitle'):sheet.custom?(sheet.mode==='cloud'?t('customCloud'):t('customLocal')):sheet.item.name):t('chooseTitle')
        var content,footer
        if(sheet.type==='choose'){
          content=h('div',null,h('p',{className:'mcp-hint'},sheet.item.name),h('div',{className:'mcp-choice'},
            h('button',{type:'button',disabled:!!busy||!sheet.item.cloud,onClick:function(){afterChoose('cloud')}},h('strong',null,t('chooseCloud')),h('small',null,sheet.item.cloud?t('chooseCloudHint'):t('unavailable'))),
            h('button',{type:'button',disabled:!!busy||!sheet.item.local,onClick:function(){afterChoose('local')}},h('strong',null,t('chooseLocal')),h('small',null,sheet.item.local?t('chooseLocalHint'):t('unavailable')))))
          footer=btn(t('cancel'),closeSheet)
        }else if(sheet.type==='choose-custom'){
          content=h('div',{className:'mcp-choice'},
            h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(){openForm('cloud',null,true)}},h('strong',null,t('customCloud')),h('small',null,t('chooseCloudHint'))),
            h('button',{type:'button',disabled:!!busy||!canMutate,onClick:function(){openForm('local',null,true)}},h('strong',null,t('customLocal')),h('small',null,t('chooseLocalHint'))),
            h('button',{type:'button',disabled:!!busy,onClick:function(){closeSheet();setTab('public');act({action:'discover'},'scan')}},h('strong',null,t('scan')),h('small',null,t('neverScanned'))))
          footer=btn(t('cancel'),closeSheet)
        }else if(sheet.type==='remove'){
          content=h('div',null,h('p',null,sheet.server.label||sheet.server.serverName),h('p',{className:'mcp-hint'},t('confirmRemove')),h('p',{className:'mcp-hint'},t('removeHint')))
          footer=[btn(t('cancel'),closeSheet),btn(t('remove'),function(){act({action:'remove',id:sheet.server.id},sheet.server.id,function(){closeSheet(true)})},{danger:true,mutation:true})]
        }else if(sheet.type==='form'){
          var editing=!!sheet.server,secretsAllowed=!editing||replaceSecrets,hidden=editing&&sheet.server.redactedFields||[]
          var fields=[]
          function inputField(key,text,value,setter,options){options=options||{};return h('label',{className:'mcp-field',key:key},text,h('input',Object.assign({value:value,onChange:function(e){setter(e.target.value)},autoComplete:'off',disabled:!!busy||connectionLocked(key)},options)),options.hint?h('small',null,options.hint):null)}
          if(sheet.custom||!sheet.item)fields.push(inputField('serverName',t('name'),name,setName,{required:true,maxLength:32,hint:t('nameHint')}),inputField('label',t('label')+' ('+t('optional')+')',label,setLabel))
          if(hidden.length)fields.push(h('div',{className:'mcp-hint',key:'redacted'},t('redactedHint'),h('label',{className:'mcp-check'},h('input',{type:'checkbox',checked:replaceRedacted,disabled:!!busy,onChange:function(e){setReplaceRedacted(e.target.checked)}}),t('replaceRedacted'))))
          if(sheet.mode==='cloud')fields.push(inputField('url',t('url'),url,setUrl,{required:!connectionLocked('url'),type:'url'}))
          else{
            fields.push(inputField('command',t('command'),command,setCommand,{required:!connectionLocked('command')}),
              h('label',{className:'mcp-field',key:'args'},t('args')+' ('+t('optional')+')',h('textarea',{value:args,onChange:function(e){setArgs(e.target.value)},disabled:!!busy||connectionLocked('args'),spellCheck:false}),h('small',null,t('argsHint'))),
              inputField('cwd',t('cwd')+' ('+t('optional')+')',cwd,setCwd,{hint:t('cwdHint')}))
            if(sheet.item&&sheet.item.local.extraArg)fields.push(inputField('path',t(sheet.item.local.extraArg==='connectionString'?'connectionString':'path'),path,setPath,{required:true,type:sheet.item.local.extraArg==='connectionString'?'password':'text'}))
          }
          if(editing)fields.push(h('div',{className:'mcp-hint',key:'secrets'},t('secretsSaved'),h('label',{className:'mcp-check'},h('input',{type:'checkbox',checked:replaceSecrets,disabled:!!busy,onChange:function(e){setReplaceSecrets(e.target.checked);setHeaders('');setEnvText('');setToken('')}}),t('replaceSecrets')),replaceSecrets?h('small',null,t('replaceSecretsHint')):null))
          if(secretsAllowed){
            if(sheet.mode==='cloud'||sheet.item&&sheet.item.local.envKey)fields.push(inputField('token',t('token')+' ('+t('optional')+')',token,setToken,{type:'password',hint:t('tokenHint')}))
            fields.push(h('label',{className:'mcp-field',key:'secret-record'},t(sheet.mode==='cloud'?'headers':'env')+' ('+t('optional')+')',h('textarea',{value:sheet.mode==='cloud'?headers:envText,onChange:function(e){(sheet.mode==='cloud'?setHeaders:setEnvText)(e.target.value)},disabled:!!busy,spellCheck:false,autoComplete:'off'}),h('small',null,t(sheet.mode==='cloud'?'headersHint':'envHint'))))
          }
          content=h('form',{onSubmit:submit},h('p',{className:'mcp-hint'},t(sheet.mode==='cloud'?'chooseCloudHint':'chooseLocalHint')),h('div',{className:'mcp-fields'},fields),formError?h('div',{className:'mcp-error-text',role:'alert'},formError):null,
            h('div',{className:'mcp-dialog-footer'},btn(t('cancel'),closeSheet),h('button',{type:'submit',className:'mcp-button mcp-primary',disabled:!!busy||!canMutate},busy?(editing?t('saving'):t('connectingBtn')):editing?t('save'):t('connect'))))
        }
        modal=h('div',{className:'mcp-overlay',onMouseDown:function(e){if(e.target===e.currentTarget&&!busy)closeSheet()}},
          h('div',{className:'mcp-dialog',role:'dialog','aria-modal':'true','aria-labelledby':'mcp-dialog-title',ref:dialogRef,onMouseDown:function(e){e.stopPropagation()}},
            h('div',{className:'mcp-dialog-head'},h('h2',{id:'mcp-dialog-title'},title),h('button',{className:'mcp-icon-button',type:'button','aria-label':t('close'),onClick:closeSheet,disabled:!!busy},'×')),
            feedback(error),content,footer?h('div',{className:'mcp-dialog-footer'},footer):null))
      }
      var readyCount=servers.filter(function(s){return ['tools_registered','ready'].includes(statusOf(s))}).length
      var errorCount=servers.filter(function(s){return s.status==='error'}).length
      var disabledCount=servers.filter(function(s){return s.enabled===false}).length
      var toolCount=servers.reduce(function(total,s){return total+(s.tools||[]).length},0)
      return h('main',{className:'mcp-manager'},h('div',{className:'mcp-manager-inner','aria-hidden':sheet?'true':undefined},
        h('header',{className:'mcp-head'},h('div',null,h('h1',null,t('title')),h('p',{className:'mcp-sub'},t('subtitle'))),
          h('div',{className:'mcp-toolbar'},h('label',{className:'mcp-search'},h('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':true},h('circle',{cx:11,cy:11,r:7}),h('path',{d:'m16 16 4 4'})),h('input',{type:'search',value:search,onChange:function(e){setSearch(e.target.value)},placeholder:t('search'),'aria-label':t('search')})),
            h('button',{type:'button',className:'mcp-icon-button','aria-label':t('refresh'),title:t('refresh'),disabled:!!busy,onClick:function(){read(true)}},'↻'),
            btn(busy==='scan'?t('scanning'):t('scan'),function(){setTab('public');act({action:'discover'},'scan')}),
            btn(t('addShort')+' +',function(){resetForm();setError('');setSheet({type:'choose-custom'})},{primary:true,mutation:true}))),
        snap&&snap.mcpClient===false?h('div',{className:'mcp-alert',role:'alert'},t('clientWarning')):null,
        snap&&snap.capabilities&&snap.capabilities.canPersist===false?h('div',{className:'mcp-alert',role:'status'},t('persistenceUnavailable')):null,
        error&&!sheet?feedback(error,function(){setError('')}):null,
        readError?feedback(readError,function(){setReadError('')}):null,
        snap?h('div',{className:'mcp-summary','aria-live':'polite'},h('span',null,t('countReady'),' ',h('strong',null,readyCount)),h('span',null,t('countErrors'),' ',h('strong',null,errorCount)),h('span',null,t('countDisabled'),' ',h('strong',null,disabledCount)),h('span',null,t('countTools'),' ',h('strong',null,toolCount))):null,
        h('div',{className:'mcp-tabs',role:'tablist','aria-label':t('title')},
          h('button',{id:'mcp-tab-connected',type:'button',role:'tab','aria-selected':tab==='connected','aria-controls':'mcp-panel-connected',tabIndex:tab==='connected'?0:-1,className:'mcp-tab',onKeyDown:changeTab,onClick:function(){setTab('connected')}},t('connectedTab')+' '+servers.length),
          h('button',{id:'mcp-tab-public',type:'button',role:'tab','aria-selected':tab==='public','aria-controls':'mcp-panel-public',tabIndex:tab==='public'?0:-1,className:'mcp-tab',onKeyDown:changeTab,onClick:function(){setTab('public')}},t('publicTab'))),
        !snap?h('div',{className:'mcp-loading',role:'status'},readError?btn(t('retry'),function(){read(true)}):t('loading')):h('div',{role:'tabpanel',id:'mcp-panel-'+tab,'aria-labelledby':'mcp-tab-'+tab},tab==='public'?publicView:connectedView),
        snap&&snap.scanWarnings.length?h('details',{className:'mcp-scan-warnings'},h('summary',null,t('scanWarnings')+' ('+snap.scanWarnings.length+')'),h('ul',null,snap.scanWarnings.map(function(warning,index){return h('li',{key:index},h('strong',null,warning.source||''),warning.sourcePath?h('div',{className:'mcp-detail'},warning.sourcePath):null,h('div',null,warning.message||warning.code))}))):null),modal)
    }
