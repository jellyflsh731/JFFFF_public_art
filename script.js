// 等整個頁面載入後再查 DOM
window.addEventListener('load', () => {
  const video = document.getElementById('video');
  const canvas = document.getElementById('canvas');
  const snap = document.getElementById('snap');
  const result = document.getElementById('result');
  const logEl = document.getElementById('log');

  // 模板元素陣列（跟 index.html 的 id 對應）
  const templates = [
    document.getElementById('template1'),
    document.getElementById('template2'),
    document.getElementById('template3'),
    document.getElementById('template4'),
    document.getElementById('template5'),
    document.getElementById('template6'),
    document.getElementById('template7'),
  ].filter(t => t !== null); // 避免某些 template 不存在造成錯誤

  function log(...args) {
    console.log(...args);
    logEl.innerText = (logEl.innerText ? logEl.innerText + '\n' : '') + args.join(' ');
  }

  // 等 OpenCV runtime 初始化
  if (typeof cv === 'undefined') {
    result.innerText = '❗ 無法找到 OpenCV，全域 cv 未定義（請檢查 opencv.js 是否載入）';
    log('cv 未定義 — 請確認 index.html 的 <script src="...opencv.js"> 正確載入且沒有使用 async。');
    return;
  }

  cv['onRuntimeInitialized'] = () => {
    log("OpenCV.js 已準備好 (onRuntimeInitialized)");
    result.innerText = '✅ OpenCV.js 載入完成，正在啟動相機...';
    startCamera();
  };

  // 開啟相機（手機會預設後鏡頭）
  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      video.srcObject = stream;
      result.innerText = '✅ 相機已啟動，準備拍照辨識';
      log('相機流已啟動');
    } catch (err) {
      console.error(err);
      result.innerText = '❌ 無法開啟相機：' + err;
      log('相機啟動錯誤：', err.toString());
    }
  }

  // 檢查模板是否載入完成
  function templatesLoaded() {
    for (let t of templates) {
      if (!t.complete) return false;
    }
    return true;
  }

  // 拍照 + 辨識
  snap.addEventListener('click', () => {
    try {
      const ctx = canvas.getContext('2d');
      // 顯示真實比對用尺寸（保留 300x300）
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      result.innerText = '📸 已拍照，開始辨識...';
      log('拍照完成，準備辨識');

      if (!templatesLoaded()) {
        alert('模板圖尚未完全載入，請稍候再試一次');
        log('模板尚未載入完成');
        return;
      }

      recognizeImageMultiTemplate();
    } catch (e) {
      console.error(e);
      log('拍照或辨識呼叫錯誤：', e.toString());
      result.innerText = '❌ 發生錯誤：' + e.toString();
    }
  });

  // 多模板比對：改成使用 canvas 作為 source，避免 new Image() 讀取問題
  function recognizeImageMultiTemplate() {
    try {
      // 以 canvas 作為來源影像（已經畫上 video 畫面）
      let src = cv.imread(canvas);
      let srcGray = new cv.Mat();
      cv.cvtColor(src, srcGray, cv.COLOR_RGBA2GRAY);

      let success = false;
      let bestScore = 0;
      let bestTemplateId = null;

      for (let t of templates) {
        // 讀取模板 element（hidden img）
        let tpl = cv.imread(t);
        let tplGray = new cv.Mat();
        cv.cvtColor(tpl, tplGray, cv.COLOR_RGBA2GRAY);

        // 若模板比來源大，縮放模板使其不大於來源
        if (tplGray.rows > srcGray.rows || tplGray.cols > srcGray.cols) {
          let newW = Math.min(tplGray.cols, srcGray.cols);
          let newH = Math.min(tplGray.rows, srcGray.rows);
          let resized = new cv.Mat();
          cv.resize(tplGray, resized, new cv.Size(newW, newH), 0, 0, cv.INTER_AREA);
          tplGray.delete();
          tplGray = resized;
          log(`${t.id} 已被縮放到 ${newW}x${newH}`);
        }

        // dst 大小會是 (W - w +1, H - h +1)
        let dst = new cv.Mat();
        try {
          cv.matchTemplate(srcGray, tplGray, dst, cv.TM_CCOEFF_NORMED);
          let mm = cv.minMaxLoc(dst);
          let score = mm.maxVal;
          log(`${t.id} 相似度: ${score.toFixed(4)}`);
          if (score > bestScore) {
            bestScore = score;
            bestTemplateId = t.id;
          }
          if (score > 0.70) { // 門檻可現場調整
            success = true;
            dst.delete();
            tpl.delete(); tplGray.delete();
            break;
          }
        } catch (err) {
          log('matchTemplate 錯誤：', err.toString());
        } finally {
          if (!dst.isDeleted) dst.delete();
          tpl.delete(); tplGray.delete();
        }
      }

      result.innerText = success ? `✅ 辨識成功！ (score=${bestScore.toFixed(3)}, template=${bestTemplateId})` : `❌ 未辨識到指定圖案 (best=${bestScore.toFixed(3)})`;
      log('辨識完成');

      src.delete(); srcGray.delete();
    } catch (err) {
      console.error(err);
      log('辨識流程發生錯誤：' + err.toString());
      result.innerText = '❌ 辨識錯誤：' + err.toString();
    }
  }
});




