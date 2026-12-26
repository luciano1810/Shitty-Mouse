const CinemaMovie = (() => {
  'use strict';
  const PI=Math.PI;
  // 绘制回收加载界面 (boot_splash.png) 伏笔的「奶酪月亮 + 跃起巨鼠剪影」核心图形！
  function drawCheeseMoon(ctx,mx,my,r,bgCol){
    const grad=ctx.createRadialGradient(mx-r*0.22,my-r*0.24,r*0.1,mx,my,r);
    grad.addColorStop(0,'#ffe47a');
    grad.addColorStop(0.68,'#f8c648');
    grad.addColorStop(1,'#e5a32e');
    ctx.fillStyle=grad;
    ctx.beginPath();ctx.arc(mx,my,r,0,PI*2);ctx.fill();
    // 奶酪孔洞
    ctx.fillStyle='rgba(202,126,24,0.34)';
    for(const [ox,oy,cr] of [[-0.36,-0.34,0.12],[0.18,-0.52,0.07],[-0.56,0.22,0.09],[0.34,0.44,0.14],[0.02,0.58,0.08],[-0.16,0.34,0.06]]){
      ctx.beginPath();ctx.arc(mx+ox*r,my+oy*r,cr*r,0,PI*2);ctx.fill();
    }
    // 标志性右上角被咬掉一大口的锯齿缺口（100% 呼应加载画面 boot_splash.png！）
    ctx.fillStyle=bgCol;
    for(const [bx,by,br] of [[0.66,-0.62,0.26],[0.86,-0.38,0.20],[0.48,-0.82,0.18]]){
      ctx.beginPath();ctx.arc(mx+bx*r,my+by*r,br*r,0,PI*2);ctx.fill();
    }
  }

  function drawLeapingRatSilhouette(ctx,cx,cy,scale,hop,flipX){
    ctx.save();
    ctx.translate(cx,cy);
    if(flipX)ctx.scale(-1,1);
    ctx.scale(scale,scale);
    ctx.rotate(-0.08+hop*0.08);
    // 柔和放映机边缘投影晕染
    ctx.fillStyle='rgba(7,19,20,0.96)';
    ctx.strokeStyle='rgba(7,19,20,0.96)';
    ctx.lineCap='round';ctx.lineJoin='round';

    // 标志性打圈翘起的细长鼠尾（与加载界面同款卷曲弧线！）
    ctx.lineWidth=7.5;
    ctx.beginPath();
    ctx.moveTo(-64,12);
    ctx.bezierCurveTo(-102,16,-126,-16,-106,-34);
    ctx.bezierCurveTo(-88,-48,-76,-12,-104,4);
    ctx.bezierCurveTo(-124,14,-144,10,-156,0);
    ctx.stroke();

    // 流线型飞跃鼠身
    ctx.beginPath();
    ctx.ellipse(-6,4,66,33,-0.14,0,PI*2);
    ctx.fill();
    // 饱满后胯与前探肩颈
    ctx.beginPath();
    ctx.ellipse(-36,12,34,26,-0.25,0,PI*2);
    ctx.fill();

    // 前伸尖吻头部
    ctx.beginPath();
    ctx.moveTo(34,-22);
    ctx.quadraticCurveTo(78,-26,108,-14);
    ctx.quadraticCurveTo(92,8,44,12);
    ctx.closePath();
    ctx.fill();

    // 一大一小两只标志性大圆耳（与 boot_splash.png 一致）
    ctx.beginPath();ctx.arc(14,-36,24,0,PI*2);ctx.fill();
    ctx.beginPath();ctx.arc(54,-32,17,0,PI*2);ctx.fill();

    // 飞跃舒展的四肢（后腿向后蹬、前爪向前扑）
    ctx.lineWidth=13;
    ctx.beginPath();ctx.moveTo(-44,24);ctx.quadraticCurveTo(-72,46,-96,52);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-26,26);ctx.quadraticCurveTo(-48,54,-66,64);ctx.stroke();
    ctx.lineWidth=11;
    ctx.beginPath();ctx.moveTo(38,14);ctx.quadraticCurveTo(70,22,96,12);ctx.stroke();
    ctx.beginPath();ctx.moveTo(30,22);ctx.quadraticCurveTo(64,36,88,26);ctx.stroke();

    // 三根锐利鼠须
    ctx.lineWidth=3.2;
    ctx.beginPath();
    ctx.moveTo(94,-16);ctx.lineTo(126,-26);
    ctx.moveTo(96,-11);ctx.lineTo(130,-10);
    ctx.moveTo(92,-6);ctx.lineTo(122,4);
    ctx.stroke();
    ctx.restore();
  }
  function draw(texture,now,liveProj,cinDone,cinDoneAt){
    const ctx=texture.image.getContext('2d');
    const W=1920,H=800; // 严格 2.40:1 CinemaScope 电影宽银幕比例，与 5.28m × 2.20m 物理银幕 1:1 正方像素（364 px/m 超清无拉伸！）
    const bgDeep='#0c2a27';

    ctx.fillStyle='#050f0f';
    ctx.fillRect(0,0,W,H);

    const drawSubtitleBar=(txt,bg='rgba(5,16,18,0.90)',col='#fff9eb')=>{
      ctx.fillStyle=bg;
      ctx.fillRect(0,664,W,92);
      ctx.fillStyle='#ffcf40';
      ctx.fillRect(0,660,W,5);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='900 44px sans-serif';
      const width=ctx.measureText(txt).width;
      if(width>W-130)ctx.font='900 '+Math.floor(44*(W-130)/width)+'px sans-serif';
      ctx.fillStyle='#040c0d';ctx.fillText(txt,W*0.5+3,713);
      ctx.fillStyle=col;ctx.fillText(txt,W*0.5,710);
    };

    if(cinDone){
      const rg=ctx.createRadialGradient(W*0.5,342,60,W*0.5,342,840);
      rg.addColorStop(0,'#184d46');rg.addColorStop(0.58,bgDeep);rg.addColorStop(1,'#051614');
      ctx.fillStyle=rg;ctx.fillRect(0,44,W,H-88);

      // 夜空星点
      ctx.fillStyle='rgba(255,242,190,0.65)';
      for(let i=0;i<36;i++){
        const sx=((i*197+83)%(W-120))+60,sy=((i*113+67)%520)+64;
        const sr=2.4+((i+Math.floor(now*4))%3)*1.2;
        ctx.beginPath();ctx.arc(sx,sy,sr,0,PI*2);ctx.fill();
      }

      // 完美正圆的被咬一口金色奶酪月亮（100% 还原加载画面 boot_splash.png！）
      drawCheeseMoon(ctx,W*0.5,332,232,bgDeep);

      // 左右两侧高对比复古影院标语
      ctx.textBaseline='middle';
      ctx.textAlign='left';
      ctx.font='900 50px sans-serif';
      ctx.fillStyle='#ffcf40';ctx.fillText('● 首映实拍爆场！',72,190);
      ctx.font='900 76px sans-serif';
      ctx.fillStyle='#a8221e';ctx.fillText('鼠害理赔案',76,294);
      ctx.fillStyle='#fff9eb';ctx.fillText('鼠害理赔案',72,290);
      ctx.font='800 36px sans-serif';
      ctx.fillStyle='#9fe3cf';ctx.fillText('十米巨鼠剪影惊现月亮银幕',72,380);

      ctx.textAlign='right';
      ctx.font='900 48px sans-serif';
      ctx.fillStyle='#ff6b57';ctx.fillText('总部紧急公关中 ▶',W-72,190);
      ctx.font='900 68px sans-serif';
      ctx.fillStyle='#fff9eb';ctx.fillText('海湾新城 CBD',W-72,290);
      ctx.font='800 36px sans-serif';
      ctx.fillStyle='#ffdf66';ctx.fillText('剪彩盛典 · 直播照常进行',W-72,380);

      // 触发后前 4.5 秒定格回放经典跃月剪影；之后跳进光束才会实时映出跃起剪影！
      const freezeReplay=(now-cinDoneAt)<4.5;
      if(liveProj){
        drawLeapingRatSilhouette(ctx,liveProj.x,liveProj.y,Math.max(1.35,Math.min(2.35,liveProj.scale)),liveProj.hop,liveProj.flipX);
      }else if(freezeReplay){
        drawLeapingRatSilhouette(ctx,W*0.5,332+Math.sin(now*6)*8,1.95,0.55,false);
      }

      // 公关插播沿用片内字体。两次播报之间留足空隙，宽度由实际字形决定。
      ctx.fillStyle='#c91e24';ctx.fillRect(0,664,W,92);
      ctx.fillStyle='#ffd24c';ctx.fillRect(0,660,W,5);
      ctx.font='900 42px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
      const ticker='● 潮湾保险紧急声明　海湾中央站「八十万剪彩盛典」照常举办　◆　铁港大厦、都会广场、南湾酒店同步直播';
      const span=Math.ceil(ctx.measureText(ticker).width)+108;
      ctx.fillStyle='#fff9eb';
      for(let x=-(now*170%span);x<W;x+=span)ctx.fillText(ticker,x,712);
    }else{
      // 未触发前：循环播放《潮湾保险 · 零鼠患公益大片》2.40:1 超清三幕电影！
      const scene=Math.floor((now/6.0)%3);
      if(scene===0){
        // 第一幕：加载画面同款金色奶酪月亮夜空（等你跳进光束补齐月亮上的飞鼠剪影！）
        const rg=ctx.createRadialGradient(W*0.5,328,60,W*0.5,328,840);
        rg.addColorStop(0,'#174842');rg.addColorStop(0.62,bgDeep);rg.addColorStop(1,'#051614');
        ctx.fillStyle=rg;ctx.fillRect(0,44,W,H-88);
        ctx.fillStyle='rgba(255,244,196,0.58)';
        for(let i=0;i<32;i++){
          const sx=((i*227+59)%(W-120))+60,sy=((i*109+73)%510)+64;
          ctx.beginPath();ctx.arc(sx,sy,2.8,0,PI*2);ctx.fill();
        }
        drawCheeseMoon(ctx,W*0.5,326,224,bgDeep);

        ctx.textBaseline='middle';
        ctx.textAlign='left';
        ctx.fillStyle='#ffdf72';ctx.font='900 44px sans-serif';
        ctx.fillText('潮湾影业 · 公益首映大片',74,210);
        ctx.fillStyle='#fff9eb';ctx.font='900 68px sans-serif';
        ctx.fillText('《七年零鼠患》',66,312);
        ctx.fillStyle='#9fe3cf';ctx.font='800 36px sans-serif';
        ctx.fillText('权威认证 · 全城无鼠安眠',74,404);

        ctx.textAlign='right';
        ctx.fillStyle='#ffdf72';ctx.font='900 44px sans-serif';
        ctx.fillText('下站盛典预告 ▶',W-74,210);
        ctx.fillStyle='#fff9eb';ctx.font='900 64px sans-serif';
        ctx.fillText('海湾新城 12 米大屏',W-74,312);
        ctx.fillStyle='#ffd24c';ctx.font='800 36px sans-serif';
        ctx.fillText('八十万剪彩 · 副总裁亲临',W-74,404);

        drawSubtitleBar('「今夜月明无鼠，潮湾影业与您共庆七年零鼠患！」');
      }else if(scene===1){
        // 第二幕在天际线前插播开幕预告。
        const sky=ctx.createLinearGradient(0,44,0,660);
        sky.addColorStop(0,'#0c2033');sky.addColorStop(1,'#1b425e');
        ctx.fillStyle=sky;ctx.fillRect(0,44,W,H-88);
        const sweep=Math.sin(now*2.2)*180;
        ctx.fillStyle='rgba(255,216,96,0.16)';
        ctx.beginPath();ctx.moveTo(390,660);ctx.lineTo(240+sweep,44);ctx.lineTo(500+sweep,44);ctx.closePath();ctx.fill();
        ctx.beginPath();ctx.moveTo(W-390,660);ctx.lineTo(W-500-sweep,44);ctx.lineTo(W-240-sweep,44);ctx.closePath();ctx.fill();
        const towers=[[48,118,410],[188,136,485],[346,112,360],[W-458,112,360],[W-324,136,485],[W-166,118,410]];
        for(const [bx,bw,bh] of towers){
          ctx.fillStyle='#0a1724';ctx.fillRect(bx,660-bh,bw,bh);
          ctx.fillStyle='rgba(255,226,142,0.45)';
          for(let wy=660-bh+32;wy<620;wy+=42)for(let wx=bx+18;wx<bx+bw-22;wx+=28)ctx.fillRect(wx,wy,14,22);
        }
        // 中央发光 12 米巨幕大屏
        ctx.fillStyle='#d42228';ctx.fillRect(510,126,900,310);
        ctx.strokeStyle='#ffcf40';ctx.lineWidth=10;ctx.strokeRect(510,126,900,310);
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#fff9eb';ctx.font='900 72px sans-serif';ctx.fillText('海湾中央站 · 12 米大屏',W*0.5,232);
        ctx.fillStyle='#ffdf66';ctx.font='900 54px sans-serif';ctx.fillText('潮湾保险豪掷八十万 · 剪彩盛典',W*0.5,350);
        // 冠名方与会场
        ctx.fillStyle='#196eb8';ctx.fillRect(410,486,1100,114);
        ctx.strokeStyle='#7cc8ff';ctx.lineWidth=5;ctx.strokeRect(410,486,1100,114);
        ctx.fillStyle='#ffffff';ctx.font='900 46px sans-serif';
        ctx.fillText('潮湾保险独家冠名　·　海湾中央站北广场',W*0.5,544);

        drawSubtitleBar('「下站狂欢：海湾中央站北侧 12 米大屏广场，副总裁携全城媒体现场剪彩！」');
      }else{
        // 第三幕：海湾新城 CBD 三大庆典分会场导览！
        ctx.fillStyle='#102433';ctx.fillRect(0,44,W,H-88);
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle='#ffcf40';ctx.font='900 62px sans-serif';
        ctx.fillText('海湾新城 CBD · 零鼠患狂欢三大分会场',W*0.5,122);
        const cards=[
          ['铁港大厦 F2','投资者涨停路演','复印机 / 股价 PPT','#1d8a5a'],
          ['都会广场 F2','¥9,999 黄金防鼠展','限量纯金防鼠盲盒','#c92d2d'],
          ['南湾酒店 F2','高管零鼠患庆功宴','三层蛋糕香槟金字塔','#b52e56']
        ];
        cards.forEach(([t1,t2,t3,col],idx)=>{
          const cx=90+idx*595;
          ctx.fillStyle='#0a1924';ctx.fillRect(cx,198,550,398);
          ctx.fillStyle=col;ctx.fillRect(cx,198,550,126);
          ctx.strokeStyle='#ffcf40';ctx.lineWidth=6;ctx.strokeRect(cx,198,550,398);
          ctx.fillStyle='#ffffff';ctx.font='900 52px sans-serif';ctx.fillText(t1,cx+275,262);
          ctx.fillStyle='#ffe68c';ctx.font='900 46px sans-serif';ctx.fillText(t2,cx+275,408);
          ctx.fillStyle='#a8d8d0';ctx.font='800 36px sans-serif';ctx.fillText(t3,cx+275,508);
        });
        drawSubtitleBar('「海湾新城三大会场，零鼠患庆典同步开幕！」');
      }

      // 实时光学投影：只有老鼠在光束内「跳起来」时，银幕上才会实时映出跃起黑鼠剪影！
      if(liveProj){
        drawLeapingRatSilhouette(ctx,liveProj.x,liveProj.y,liveProj.scale,liveProj.hop,liveProj.flipX);
      }
    }

    // 影院宽银幕胶片黑边与场次字样
    ctx.fillStyle='#050d0d';
    ctx.fillRect(0,0,W,44);
    ctx.fillRect(0,H-44,W,44);
    ctx.fillStyle='rgba(255,244,210,0.55)';
    ctx.font='700 24px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillText('STARLIGHT CINEMA · HALL 01 · 2.40:1 SCOPE',36,22);
    ctx.textAlign='right';
    ctx.fillText(cinDone?'LIVE ALERT · CBD 12M SCREEN':'REEL 02 · TIDE BAY INSURANCE',W-36,22);
    texture.needsUpdate=true;
  }

  return {draw};
})();
