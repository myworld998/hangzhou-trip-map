(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const $$=s=>Array.from(document.querySelectorAll(s));
  const escape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const glyphs={
    share:'M8.6 10.5 15 6.8M8.6 13.5 15 17.2M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    book:'M12 6C9 4 5 4 2 5v15c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v15',
    fold:'m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15m8-12v15',
    eat:'M4 2v6c0 4 7 4 7 0V2M7.5 2v20M20 2c-4 0-5 6-5 10h5m0-10v20',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'m6 6 12 12M18 6 6 18',
    target:'M2 8V4a2 2 0 0 1 2-2h4m8 0h4a2 2 0 0 1 2 2v4m0 8v4a2 2 0 0 1-2 2h-4M8 22H4a2 2 0 0 1-2-2v-4m14-4a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    expand:'m6 15 6-6 6 6',right:'m9 5 7 7-7 7',external:'M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4M14 3h7v7M21 3 10 14',
    nav:'M21 3 3 10l8 3 3 8Z',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    walk:'M15.5 4a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 1 1 3.4 0ZM5 13 7 9l5-2 3 5 4 1m-7-6-2 7 5 3 1 5M10 14l-2 4-4 3',
    bus:'M4 17V6c0-4 16-4 16 0v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4 12h16M4 7h16M7 15h1m8 0h1M6 19v2m12-2v2',
    boat:'M6 17 3 12l9-3 9 3-3 5M6 11V5h12v6M12 5V2m0 7v7M2 20q2 2 5 0t5 0 5 0 5 0',
    copy:'M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM3 16V4a2 2 0 0 1 2-2h10',
    bulb:'M8 17v-2.5C2 10.5 5 2 12 2s10 8.5 4 12.5V17ZM9 21h6M9 10l3 2 3-2m-3 2v5',
    bridge:'M2 14Q12 3 22 14M3 15h4q5-9 10 0h4M5 10V8m4 0V6m4 2V6m4 4V8M3 19q3-1 9 0t9 0',
    leaf:'M3 21c5-7 13-9 17-18C7 3 2 10 5 18m2-2C15 21 22 13 20 3M9 14l1-5m2 2 4 1',
    gate:'M2 10Q9 9 12 3q3 6 10 7ZM5 10v9m14-9v9M3 20h18M9 20v-5q3-4 6 0v5M12 2v2M4 12h16'
  };
  const ico=(name,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[name]||glyphs.pin}"/></svg>`;
  $$('[data-symbol]').forEach(e=>e.innerHTML=ico(e.dataset.symbol,19));
  if(!window.GUIDE||!window.GEO){
    $('#unavailable').hidden=false;
    $('#unavailable').innerHTML='行程资料加载失败，请刷新重试。<br><button data-reload>重新加载</button>';
    $('[data-reload]').onclick=()=>location.reload();
    return;
  }
  const {days,spots,meals,notes,sources}=window.GUIDE;
  const {points,paths,days:sequences,base}=window.GEO;
  const byId=new Map();
  const phone=matchMedia('(max-width:720px) and (min-height:461px), (max-width:530px)');
  const handheld=()=>/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
  const latlng=pair=>[pair[1],pair[0]];
  const list=$('#list'), card=$('#card'), sheet=$('#sheet'), atlas=$('#atlas');
  const state={day:0,tab:'tour',pins:false,id:'',wide:false};
  let map,routes,pins,tiles,labels,alertTimer,layoutFrame,mapHadData=false;
  let marks=[];
  days.forEach((d,i)=>{
    d.index=i;
    d.places=sequences[i].map((key,j)=>{
      const entry=Object.assign(spots[key],{day:i,order:j+1,ll:points[key]});
      byId.set(key,entry);
      return entry;
    });
    d.meals=meals.filter(m=>sequences[i].includes(m.near));
    d.meals.forEach(m=>{m.food=true;m.day=i;byId.set(m.id,m)});
    d.km=(d.places.reduce((sum,s)=>sum+(paths[s.id]?.m||0),0)/1000).toFixed(1);
  });
  const current=()=>days[state.day];
  const modeColor=t=>t==='boat'?'#176fab':t==='walk'?current()?.ink:'#715080';
  const active=()=>byId.get(state.id);
  const optional=(s,code)=>s?code:'';
  const routeURL=(item,which='main')=>{
    const native=which==='main'&&handheld();
    const field=s=>s.replace(/,/g,'，');
    const title=field(item.navName||item.name+(item.food?' '+item.branch:''));
    let method,fields;
    if(which==='pier'||item.search){
      method='search';
      fields={keyword:which==='pier'?'杭州 西湖 隐秀桥码头':item.search,city:'330100',center:item.ll.join(','),view:'list'};
    }else if(which==='from'||(native&&!item.approx&&!item.trail&&item.travel!=='boat')){
      method='navigation';
      fields={to:item.ll.join(',')+','+title,mode:item.travel==='bus'||item.travel==='transfer'?'bus':'walk'};
      if(which==='from'&&item.order>1){
        const from=days[item.day].places[item.order-2];
        fields.from=from.ll.join(',')+','+field(from.navName||from.name);
      }
    }else{
      method='marker';
      fields=item.poi?{poiid:item.poi,name:title}:{position:item.ll.join(','),name:title};
    }
    const params=new URLSearchParams({...fields,src:'hangzhou-walk',callnative:native?'1':'0'});
    return 'https://uri.amap.com/'+method+'?'+params.toString().replace(/%2C/gi,',');
  };
  const ext='target="_blank" rel="noopener noreferrer"';
  const navLink=(item,cls='to')=>{
    const cta=item.search?'高德搜店':(item.trail||item.approx||item.travel==='boat'?'高德查看':'高德导航');
    const label=item.search&&!item.food?'高德查找':cta;
    return `<a href="${escape(routeURL(item))}" ${ext} class="${cls}" aria-label="${label}，${escape(item.name)}">${ico('nav',cls==='to'?20:17)}<span>${cls==='to'?(item.search?'查找':'高德'):label}</span></a>`;
  };
  const branchName=item=>item.name+(item.food?'（'+item.branch+'）':'');
  function referenceLinks(refs){
    return refs.map(r=>{
      const manual=typeof r==='number', [t,u]=manual?[notes[r-1].title,notes[r-1].url]:sources[r];
      return `<a class="link" href="${escape(u)}" ${ext}><span>${manual?'<em>笔记 '+r+'</em>':''}${escape(t)}${manual?'<small>'+escape(notes[r-1].use)+'</small>':''}</span>${ico('external',15)}</a>`;
    }).join('');
  }
  const showStatus=msg=>{
    const el=$('#notice');el.textContent=msg;el.hidden=false;
    clearTimeout(alertTimer);alertTimer=setTimeout(()=>{el.hidden=true},2400);
  };
  function showSheet(title,html){
    $('#sheet-title').textContent=title;
    $('#sheet-body').innerHTML=html+'<p class="feedback" role="status"></p>';
    $('#sheet-body').scrollTop=0;
    if(!sheet.open) sheet.showModal();
  }
  async function copy(text,kind){
    const msg=kind+'已复制';
    try{
      await navigator.clipboard.writeText(text);
      if(sheet.open) $('#sheet-body .feedback').textContent=msg;
      else showStatus(msg);
    }catch{
      showSheet('长按复制'+kind,'<textarea readonly aria-label="复制内容">'+escape(text)+'</textarea>');
      $('#sheet-body textarea').select();
    }
  }
  const actions=(s,extra=false)=>`<div class="actions">${navLink(s,'go')}<button data-act="copy" data-id="${s.id}">${ico('copy',16)}复制地址</button>${extra?'<button data-act="details">详情'+ico('right',15)+'</button>':''}</div>`;
  function details(s){
    const near=s.food?spots[s.near]:null;
    const move=(s.order>1&&s.travel!=='boat'&&!s.trail&&!s.search)?
      `<a class="link" href="${escape(routeURL(s,'from'))}" ${ext}>从上一站出发 · ${days[s.day].places[s.order-2].name}${ico('external',15)}</a>`:'';
    const nearby=s.food?[near]:meals.filter(m=>m.near===s.id);
    showSheet(branchName(s),`
      <p class="info-addr">${ico('pin',16)}${s.address}</p>
      <p><b>${s.food?s.period+' · ':s.time+'　'}${s.short}</b></p>
      <p>${s.detail}</p>
      ${optional(s.approx,'<p class="aux">图钉标在门店附近。请在高德核对招牌、地址和当天营业状态。</p>')}
      ${s.next?'<a class="link" href="'+escape(routeURL(s,'pier'))+'" '+ext+'>查找隐秀桥码头'+ico('external',15)+'</a>':''}
      ${actions(s)}
      ${move}
      <a class="link" href="${escape(routeURL(s,'web'))}" ${ext}>在高德网页版查看${ico('external',15)}</a>
      ${nearby.length?'<h3>'+(s.food?'附近行程':'这一站吃什么')+'</h3>':''}
      ${nearby.map(n=>`<button class="link" data-act="select" data-id="${n.id}"><span>${branchName(n)}<small>${n.short}</small></span>${ico('right',15)}</button>`).join('')}
      <h3>参考资料</h3>${referenceLinks(s.refs)}
    `);
  }
  function dayPlan(){
    const d=current(); if(!d) return about();
    showSheet(d.title,`
      <h3>从哪里开始</h3><p>${d.start}</p>
      <h3>途中提醒</h3><p>${d.tip}</p>
      <h3>想少走一点</h3><p>${d.cut}</p>
      <h3>如何返程</h3><p>${d.exit}</p>
      <p class="aux">站间步行约 ${d.km} 公里，按地图游线估算，未计景点内绕行、进店、往返住处和接驳。时间可以按日落、预约和客流前后调整。</p>
      <h3>参考资料</h3>${referenceLinks(d.refs)}`);
  }
  function about(){
    showSheet('出行须知',`
      <p>按三个完整游览日安排。晴天留给西湖，灵隐放在约到的那天，德寿宫尽量避开周一。</p>
      <h3>出发前先确认</h3>
      <p><b>灵隐飞来峰</b>　提前 1–7 天在「杭州灵隐飞来峰」实名预约。未约上看线上候补，入园带预约凭证和有效证件原件。</p>
      <p><b>德寿宫</b>　个人常规免预约，周一闭馆，节假日另行通知。</p>
      <p><b>湖船和溪谷</b>　环湖船按现场风浪和班次决定。溪流涨水就不走十八涧。红枫、银杏和灯饰都是季节景观。</p>
      ${referenceLinks(['temple','waitlist','palace','boat','valley'])}
      <h3>地图怎么用</h3>
      <p>点日期换线，点编号或清单看详情。切到「美食」看各家分店。点「分享」复制当前这一天或这家店的链接。</p>
      <p>步行实线按公开路网和路口整理。乘船和换乘虚线只标方向。图上距离不含进园游览，实际以现场指示和高德实时规划为准。</p>
      <p>本页不读取位置。手机点击导航后，由高德按你的设置确定起点。应用内浏览器没能唤起高德时，可用地点详情里的网页版或复制地址。</p>
      <h3>十篇小红书笔记</h3>
      <p class="aux">以下是各篇的使用说明，原文可能需要登录或在小红书内打开。季节照片不代表实时景色。</p>
      ${referenceLinks(notes.map((_,i)=>i+1))}
      <h3>补充核对</h3>${referenceLinks(['lou','dinner','qx','crab','zwg','noodles','local','wx','juying','onion','fish','xf','tofu'])}
      <h3>地图资料</h3>
      <p class="aux">整理于 2027 年 1 月 1 日。底图由高德地图提供，地点检索和导航使用 <a class="inline" href="https://lbs.amap.com/api/uri-api/summary" ${ext}>高德 URI API</a>。游线与备用图使用 <a class="inline" href="https://www.openstreetmap.org/copyright" ${ext}>© OpenStreetMap 贡献者</a> 数据。整理后的 <a class="inline" href="./geometry.js" ${ext}>路线数据</a> 以 ODbL 1.0 许可提供。地图组件 <a class="inline" href="./vendor/leaflet/LICENSE" ${ext}>Leaflet</a>，题字 <a class="inline" href="./vendor/type/OFL.txt" ${ext}>马善政毛笔楷书</a>。</p>
    `);
  }
  function row(s,last){
    const leg=paths[s.id],food=s.food;
    const linked=food?[]:meals.filter(m=>m.near===s.id&&!m.offroute);
    const transfer=leg&&leg.mode!=='walk';
    const direction=food?'' : s.from||(leg?'步行约 '+(leg.m<1000?Math.round(leg.m/10)*10+' 米':(leg.m/1000).toFixed(1)+' 公里'):'从这里出发');
    const type=transfer?(leg.mode==='boat'?'water':'ride'):'';
    return `<div class="step${last?' last':''}${food?' food-row':''}" data-row="${s.id}">
      <button class="open" data-act="select" data-id="${s.id}" aria-label="查看${branchName(s)}，${s.short}">
        <span class="index">${food?ico('eat',15):s.order}</span>
        <span class="copy">
          <span class="name"><time class="time">${food?s.period:s.time}</time>${s.name}${s.badge?'<span class="note">'+s.badge+'</span>':''}</span>
          ${food?'<span class="branch">'+s.branch+' · '+s.address+'</span>':''}
          <span class="sub">${s.short}</span>
          ${food?'':`<span class="arrival ${type}">${ico(!leg?'pin':!transfer?'walk':type==='ride'?'bus':'boat',14)}${direction}</span>`}
          ${linked.length?'<span class="eat-on-way">'+ico('eat',14)+(linked.length===1?linked[0].name:linked.map(m=>m.name.split('·')[0].replace('孙奶奶葱包桧','葱包桧')).slice(0,2).join('、')+(linked.length>2?'等 '+linked.length+' 家':''))+'</span>':''}
        </span>
      </button>${navLink(s)}
    </div>`;
  }
  function renderList(){
    const d=current(),food=state.tab==='food';
    document.documentElement.style.setProperty('--day',d?.ink||'#006c65');
    $$('#dates button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.day)));
    $('#overview').setAttribute('aria-pressed',String(!d));
    $('#overview span').textContent=d?'三天总览':'返回当天';
    $('#eat-pins').hidden=!d||food;
    $('#eat-pins').setAttribute('aria-pressed',String(state.pins));
    $('#eat-pins span').textContent=state.pins?'隐藏美食':'显示美食';
    $('#switcher').hidden=!d;
    const stats=d?
      `<span>${ico('clock',15)}${d.range}</span><span>${ico('walk',15)}站间约 ${d.km} km</span>`:
      `<span>${ico('fold',15)}3 条路线</span><span>${ico('eat',15)}${meals.length} 家餐馆小吃</span>`;
    $('#summary').innerHTML=`<h2>${ico(d?.icon||'fold',29)}${d?.title||'三天游览总览'}</h2><div class="meta">${stats}</div><p>${d?.lead||'点选一条路线，查看各站建议时间和沿途小店。'}</p>`;
    if(!d){
      list.innerHTML=days.map((a,i)=>`<button class="block-link" data-act="date" data-day="${i}" style="--tone:${a.ink}"><span><b><strong>D${i+1}</strong>${a.title}</b><span class="sub">${a.lead}</span><span class="mini">${ico('walk',15)} 约 ${a.km} km　${a.places.length} 站　${a.meals.length} 家美食</span></span>${ico('right')}</button>`).join('')+'<div class="list-end">步行里程仅含站间路段。坐船、乘车和景点内绕行另计。<br><button data-act="about">查看预约、交通与来源 '+ico('right',14)+'</button></div>';
    }else{
      $('#tour-tab').innerHTML=ico('fold',16)+'行程 <small>'+d.places.length+'</small>';
      $('#food-tab').innerHTML=ico('eat',16)+'美食 <small>'+d.meals.length+'</small>';
      $('#tour-tab').setAttribute('aria-pressed',String(!food));
      $('#food-tab').setAttribute('aria-pressed',String(food));
      if(food){
        let prev;
        list.innerHTML=d.meals.map((m,i)=>{
          const header=m.offroute?'单独绕行':spots[m.near].name+'附近';
          const h=header===prev?'':`<div class="area-head">${ico('pin',15)}${header}<small>${m.offroute?'出发前核实':'第 '+spots[m.near].order+' 站'}</small></div>`;
          prev=header;
          return h+row(m,i===d.meals.length-1);
        }).join('')+'<div class="list-end">按路段分组，选一两家即可。图钉标示大致位置，营业与排队情况请在高德核对。</div>';
      }else{
        list.innerHTML=d.places.map((s,i)=>row(s,i===d.places.length-1)).join('')+`<div class="list-end"><p>${d.exit}</p><p>${d.cut}</p><button data-act="plan">查看交通与提醒 ${ico('right',14)}</button></div>`;
      }
    }
    list.scrollTop=0;
    atlas.setAttribute('aria-label',(d?.title||'杭州三天总览')+'地图');
    $('#legend').innerHTML=!d?days.map((a,i)=>`<span class="key"><i style="--key:${a.ink}"></i>D${i+1}</span>`).join(''):
      (food?'<span class="key">'+ico('eat',14)+'点餐馆查看详情</span>':
      '<span class="key"><i></i>步行</span>'+optional(state.day===0,'<span class="key"><i class="boat"></i>乘船</span>')+optional(state.day!==2,'<span class="key"><i class="bus"></i>乘车</span>')+optional(state.day===2,'<span class="key">按编号游览</span>'));
  }
  function initMap(){
    if(!window.L){$('#unavailable').hidden=false;return}
    map=L.map('map',{center:[30.245,120.145],zoom:13,minZoom:10,maxZoom:19,zoomControl:false,attributionControl:false,zoomSnap:.1,zoomDelta:1,wheelPxPerZoomLevel:95,zoomAnimation:false,markerZoomAnimation:false,fadeAnimation:false,preferCanvas:true,maxBounds:[[29.99,119.80],[30.56,120.53]],maxBoundsViscosity:1});
    const lower=map.createPane('localMap');
    lower.style.zIndex=190;lower.style.pointerEvents='none';
    const bg=L.canvas({pane:'localMap',padding:.3});
    L.polygon(base.water.map(r=>r.map(latlng)),{renderer:bg,interactive:false,fillColor:'#c3e3ea',fillOpacity:1,color:'#add7dc',weight:1}).addTo(map);
    L.polyline(base.streets.map(r=>r.map(latlng)),{renderer:bg,color:'#fff',opacity:.95,weight:3,interactive:false}).addTo(map);
    const names=[['西湖',120.1478,30.2425],['孤山',120.1423,30.2520],['南山路',120.153,30.2326],['湖滨',120.162,30.2542],['吴山',120.1646,30.2356],['鼓楼',120.1715,30.238],['龙井村',120.1065,30.2206],['九溪',120.115,30.198],['灵隐',120.100,30.2424],['上天竺',120.095,30.228],['满觉陇',120.126,30.218],['北山街',120.144,30.2564],['杨公堤',120.1311,30.243]];
    labels=L.layerGroup().addTo(map);
    names.forEach(([name,x,y])=>L.marker([y,x],{pane:'localMap',interactive:false,keyboard:false,icon:L.divIcon({html:`<div class="maptext ${name==='西湖'?'lake':''}">${name}</div>`,className:'',iconSize:[70,28]})}).addTo(labels));
    routes=L.layerGroup().addTo(map);pins=L.layerGroup().addTo(map);
    map.on('moveend zoomend resize',scheduleLabels);
    map.on('click',()=>{if(state.id)selectNone(false)});
    mountTiles();
  }
  function mountTiles(){
    const status=$('#tile-status');
    if(tiles){tiles.off();tiles.remove()}
    status.textContent='游线示意';
    let failures=0;
    mapHadData=false;
    tiles=L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}',{
      subdomains:'1234',maxNativeZoom:18,maxZoom:19,referrerPolicy:'no-referrer',updateWhenIdle:true,keepBuffer:1
    });
    const failed=()=>{status.innerHTML=(mapHadData?'底图缺块':'备用图')+' · <button data-act="retry">重试</button>'};
    tiles.on('tileload',()=>{
      if(!mapHadData){
        mapHadData=true;
        if(!failures)status.textContent='游线示意';
      }
    });
    tiles.on('tileerror',()=>{failures++;failed()});
    tiles.on('loading',()=>{failures=0});
    tiles.on('load',()=>{if(failures||!mapHadData)failed();else status.textContent='游线示意'});
    tiles.addTo(map);
    const layer=tiles;
    setTimeout(()=>{if(layer===tiles&&!mapHadData)failed()},7000);
  }
  function itineraryBounds(d,food=false){
    const pts=[];
    if(food){
      d.meals.forEach(m=>pts.push(latlng(m.ll)));
      return pts;
    }
    d.places.forEach(s=>pts.push(...(paths[s.id]?.path||[s.ll]).map(latlng)));
    return pts;
  }
  function fit(){
    if(!map||state.wide)return;
    const d=current();
    const pts=d?itineraryBounds(d,state.tab==='food'):days.flatMap(d=>itineraryBounds(d));
    if(d&&state.pins&&state.tab==='tour')d.meals.forEach(m=>pts.push(latlng(m.ll)));
    const compact=map.getSize().y<490;
    map.fitBounds(pts,{paddingTopLeft:compact?[35,49]:[65,76],paddingBottomRight:compact?[35,60]:[64,72],maxZoom:16.8,animate:false});
    scheduleLabels();
  }
  function addMark(s,region=false){
    const d=days[s.day],tone=s.food?'#a34813':d.ink;
    const label=region?'D'+(d.index+1)+' '+d.short:s.pin||s.name.split('·')[0];
    const cls=region?' regional':s.food?' food':'';
    const html=`<div class="spot${cls}${state.id===s.id?' picked':''}" style="--tone:${tone}"><span class="disc">${region?ico(d.icon,21):s.food?ico('eat',16):s.order}</span><span class="tag">${label}</span></div>`;
    const marker=L.marker(latlng(s.ll),{title:region?d.title:branchName(s),keyboard:true,autoPanOnFocus:false,bubblingMouseEvents:false,icon:L.divIcon({className:'pinbox',iconSize:[44,44],iconAnchor:[22,22],html}),zIndexOffset:state.id===s.id?2500:region?900:s.food?400:100});
    marker.addTo(pins);
    marker.getElement().setAttribute('aria-label',region?d.title:'查看'+branchName(s));
    const open=keyboard=>{
      if(region){chooseDay(s.day);if(keyboard)$('.date[aria-pressed="true"]').focus({preventScroll:true})}
      else select(s.id,keyboard);
    };
    marker.on('click',()=>open(false));
    marker.getElement().addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();open(true)}});
    const key=s.id===state.id?0:region?1:s.food?2:s.order===1||s.order===d.places.length?3:['guo','autumn','yanshu','longjing','gulou','dama','quyuan','sunset','yujie'].includes(s.id)?4:5;
    marks.push({marker,s,key,region});
  }
  function draw(){
    if(!map)return;
    pins.clearLayers();routes.clearLayers();marks=[];
    const d=current(),food=state.tab==='food';
    for(const day of (d?[d]:days)){
      for(const s of day.places.slice(1)){
        const v=paths[s.id],strip=v.path.map(latlng);
        const color=v.mode==='walk'||!d?day.ink:modeColor(v.mode);
        const dash=v.mode==='walk'?null:v.mode==='boat'?'2 8':'7 7';
        const weight=food?3:!d?4:phone.matches?4.1:4.8;
        const line={weight,interactive:false,lineJoin:'round',lineCap:'round',smoothFactor:.6};
        L.polyline(strip,{...line,color:'#fff',opacity:food?.6:.94,weight:weight+3.6}).addTo(routes);
        L.polyline(strip,{...line,color,dashArray:dash,opacity:food?.45:.95}).addTo(routes);
      }
      if(!d){
        const anchor=['quyuan','jian','gulou'][day.index];
        addMark(spots[anchor],true);
      }else{
        if(!food)day.places.forEach(s=>addMark(s));
        if(food||state.pins)day.meals.forEach(s=>addMark(s));
      }
    }
    scheduleLabels();
  }
  // Place stop labels near their pins. Hide a label before allowing it to cover another stop.
  function scheduleLabels(){
    cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(layout);
  }
  function layout(){
    if(!map||state.wide)return;
    const {x:w,y:h}=map.getSize();
    const ar=atlas.getBoundingClientRect(),occupied=[],shown=[];
    const overlap=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
    for(const el of $$('.map-top button,.tools button,#legend,.attribution,#card')){
      if(!el.getClientRects().length)continue;
      const r=el.getBoundingClientRect();
      occupied.push({l:r.left-ar.left-3,t:r.top-ar.top-3,r:r.right-ar.left+3,b:r.bottom-ar.top+3});
    }
    const controls=occupied.slice();
    for(const row of [...marks].sort((a,b)=>a.key-b.key)){
      const {marker,s,region}=row;
      const el=marker.getElement();if(!el)continue;
      const at=map.latLngToContainerPoint(marker.getLatLng());
      const tag=el.querySelector('.tag'),spot=el.querySelector('.spot');
      const a=region||s.id===state.id?19:s.food||!phone.matches?15:13;
      const off=at.x<0||at.x>w||at.y<0||at.y>h;
      tag.hidden=true;
      el.tabIndex=off?-1:0;
      el.style.visibility=off?'hidden':'visible';
      if(off)continue;
      // Keep the geographical anchor fixed. Fan overlapping badges out with a leader.
      let dx=0,dy=0;
      const fits=(x,y)=>{
        if(x<a||x>w-a||y<a||y>h-a)return false;
        if(shown.some(p=>Math.hypot(p.x-x,p.y-y)<a+p.a+1))return false;
        return !controls.some(b=>overlap({l:x-a,r:x+a,t:y-a,b:y+a},b));
      };
      if(!fits(at.x,at.y)&&s.id!==state.id){
        const nearest=shown.reduce((best,v)=>{
          const dist=Math.hypot(v.x-at.x,v.y-at.y);
          return dist<best.dist?{...v,dist}:best;
        },{dist:Infinity});
        const start=nearest.dist<36?Math.atan2(at.y-nearest.y,at.x-nearest.x):Math.atan2(h/2-at.y,w/2-at.x);
        search:for(let r=3;r<=90;r+=3){
          for(let k=0;k<24;k++){
            const theta=start+Math.ceil(k/2)*(k%2?1:-1)*Math.PI/12;
            const u=Math.round(r*Math.cos(theta)),v=Math.round(r*Math.sin(theta));
            if(fits(at.x+u,at.y+v)){dx=u;dy=v;break search}
          }
        }
      }
      const x=at.x+dx,y=at.y+dy,distance=Math.hypot(dx,dy);
      spot.style.transform='translate('+dx+'px,'+dy+'px)';
      el.classList.toggle('offset',distance>a);
      el.style.setProperty('--ray',distance+'px');
      el.style.setProperty('--angle',Math.atan2(dy,dx)+'rad');
      el.style.setProperty('--tone',s.food?'#a34813':days[s.day].ink);
      shown.push({...row,x,y,tag,a});
      occupied.push({l:x-a,r:x+a,t:y-a,b:y+a});
      if(distance>a)occupied.push({l:at.x-4,r:at.x+4,t:at.y-4,b:at.y+4});
    }
    for(const {x,y,tag,s,region} of shown){
      tag.hidden=false;
      const width=tag.offsetWidth,height=tag.offsetHeight;
      const gap=region?23:18;
      const order=x<w*.47?['left','right','up','down']:['right','left','up','down'];
      let placed=false;
      position:for(const shift of [0,6,-6,11,-11]){
        for(const pos of order){
          const side=pos==='left'||pos==='right';
          const l=(pos==='right'?x+gap:pos==='left'?x-gap-width:x-width/2)+(side?0:shift);
          const top=(pos==='up'?y-gap-height:pos==='down'?y+gap:y-height/2)+(side?shift:0);
          const r={l:l-2,r:l+width+2,t:top-2,b:top+height+2};
          if(r.l<3||r.t<3||r.r>w-3||r.b>h-3||occupied.some(b=>overlap(r,b)))continue;
          tag.dataset.pos=pos;
          tag.style.marginTop=side?shift+'px':'';
          tag.style.marginLeft=side?'':shift+'px';
          occupied.push(r);placed=true;break position;
        }
      }
      if(!placed)tag.hidden=true;
    }
  }
  function focusOn(s){
    if(!map||state.wide)return;
    const size=map.getSize();
    const z=Math.max(map.getZoom(),s.food?16.85:16.15);
    const narrow=phone.matches||size.x<420||size.y<470;
    const available=card.getBoundingClientRect().top-atlas.getBoundingClientRect().top;
    const aim=L.point(size.x*(narrow?.5:.55),Math.max(23,Math.min(available-24,narrow?available*.49:size.y*.39)));
    const center=map.project(latlng(s.ll),z).add(size.divideBy(2)).subtract(aim);
    map.setView(map.unproject(center,z),z,{animate:false});
    scheduleLabels();
  }
  function writeHash(){
    const params=new URLSearchParams({day:state.day<0?'all':String(state.day+1)});
    if(state.tab==='food')params.set('view','food');
    if(state.pins&&state.tab==='tour')params.set('food','1');
    if(state.id)params.set('stop',state.id);
    try{history.replaceState(null,'','#'+params)}catch{/* file preview retains navigation without a hash */}
  }
  function setPanel(flag){
    state.wide=flag;
    $('main').classList.toggle('expanded',flag);
    $('#resize').setAttribute('aria-expanded',String(flag));
    $('#resize').setAttribute('aria-label',flag?'显示地图':'展开清单');
    if(map&&!flag)map.invalidateSize({animate:false,pan:false});
  }
  let returnList=null;
  function selectNone(reset=true){
    const refocus=card.contains(document.activeElement)?state.id:'';
    state.id='';card.hidden=true;atlas.classList.remove('show-card');
    $$('.step.active').forEach(e=>e.classList.remove('active'));
    if(returnList){
      const {tab,pins,scroll}=returnList;
      returnList=null;
      Object.assign(state,{tab,pins});renderList();list.scrollTop=scroll;
    }
    draw();if(reset)fit();
    if(refocus){
      const origin=marks.find(row=>row.s.id===refocus)?.marker.getElement();
      (origin||$('[data-row="'+refocus+'"] .open')||$('#tour-tab')).focus({preventScroll:true});
    }
    writeHash();
  }
  function select(id,keyboard=false){
    const s=byId.get(id); if(!s)return;
    if(sheet.open)sheet.close();
    const tab=s.food?'food':'tour';
    if(s.day!==state.day||state.tab!==tab){
      if(s.day===state.day&&s.food&&state.pins){
        returnList={tab:state.tab,pins:true,scroll:list.scrollTop};
      }else returnList=null;
      state.day=s.day;state.tab=tab;state.pins=false;renderList();
    }
    state.id=id;
    card.scrollTop=0;
    if(state.wide)setPanel(false);
    const d=current();
    card.style.setProperty('--accent',s.food?'#a34813':d.ink);
    const sub=s.food?(s.period+'　'+s.branch):('第 '+s.order+' 站　'+s.time+(s.badge?'　'+s.badge:''));
    const detail=s.food?s.short+'。'+s.detail:s.detail;
    card.innerHTML=`
      <button data-act="dismiss" class="dismiss" aria-label="关闭地点详情">${ico('close',19)}</button>
      <span class="mini">${ico(s.food?'eat':d.icon,16)}${sub}</span>
      <h3>${s.name}</h3>
      <div class="addr">${ico('pin',14)}${s.address}</div>
      <p class="detail">${detail}</p>
      ${actions(s,true)}`;
    card.hidden=false;atlas.classList.add('show-card');
    $$('.step.active').forEach(e=>e.classList.remove('active'));
    const line=$('[data-row="'+s.id+'"]');
    if(line){
      line.classList.add('active');
      const r=line.getBoundingClientRect(),l=list.getBoundingClientRect();
      if(r.top<l.top||r.bottom>l.bottom||phone.matches)list.scrollTop+=r.top-l.top;
    }
    draw();focusOn(s);writeHash();
    if(keyboard)card.focus({preventScroll:true});
  }
  let previous=0;
  function chooseDay(i,tab='tour',showFood=false){
    if(![-1,0,1,2].includes(i))return;
    returnList=null;
    if(i<0&&current())previous=state.day;
    Object.assign(state,{day:i,tab:i<0?'tour':tab,id:'',pins:i>=0&&showFood});
    card.hidden=true;atlas.classList.remove('show-card');setPanel(false);
    renderList();draw();fit();writeHash();
  }
  function restore(){
    const q=new URLSearchParams(location.hash.slice(1));
    const day=q.get('day');
    const s=byId.get(q.get('stop'));
    const i=s?s.day:day==='all'?-1:['1','2','3'].includes(day)?Number(day)-1:0;
    chooseDay(i,(s?s.food:q.get('view')==='food')?'food':'tour',q.get('food')==='1');
    if(s)select(s.id);
  }
  const handlers={
    date:el=>chooseDay(Number(el.dataset.day)),
    overview:()=>chooseDay(current()?-1:previous),
    tour:()=>chooseDay(state.day),
    food:()=>chooseDay(state.day,'food'),
    'food-pins':()=>chooseDay(state.day,'tour',!state.pins),
    select:(el,event)=>select(el.dataset.id,event.detail===0),
    panel:()=>{if(state.id)selectNone(false);setPanel(!state.wide);if(!state.wide)fit()},
    dismiss:()=>selectNone(true),
    plus:()=>map?.zoomIn(1),
    minus:()=>map?.zoomOut(1),
    fit:()=>selectNone(true),
    retry:()=>{if(map)mountTiles()},
    about,plan:dayPlan,
    details:()=>{if(active())details(active())},
    'close-sheet':()=>sheet.close(),
    copy:el=>{const m=byId.get(el.dataset.id);if(m)copy('杭州 '+branchName(m)+' '+m.address,'地址')},
    share:()=>copy(location.href,'地图链接')
  };
  $('#dates').innerHTML=days.map((d,i)=>`<button class="date" data-act="date" data-day="${i}" style="--tone:${d.ink}" aria-pressed="false" aria-label="第${i+1}天 ${d.title}"><b>D${i+1}</b>${d.short}</button>`).join('');
  document.addEventListener('click',event=>{
    const el=event.target.closest('[data-act]');
    if(el&&Object.hasOwn(handlers,el.dataset.act))handlers[el.dataset.act](el,event);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!sheet.open&&state.id)selectNone(true);
  });
  sheet.addEventListener('click',ev=>{
    if(ev.target!==sheet)return;
    const r=sheet.getBoundingClientRect();
    if(ev.clientY<r.top||ev.clientY>r.bottom||ev.clientX<r.left||ev.clientX>r.right)sheet.close();
  });
  window.addEventListener('hashchange',restore);
  try{initMap()}catch(e){map=null;$('#unavailable').hidden=false;console.warn('地图组件未加载，行程和高德链接仍可用。')}
  restore();
  if(map){
    let sizeFrame;
    new ResizeObserver(()=>{
      if(state.wide&&(!phone.matches||innerHeight<461))setPanel(false);
      if(state.wide)return;
      cancelAnimationFrame(sizeFrame);
      sizeFrame=requestAnimationFrame(()=>{
        map.invalidateSize({animate:false,pan:false});
        if(active())focusOn(active());else fit();
      });
    }).observe(atlas);
  }
})();
