const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const snap = document.getElementById('snap');
const result = document.getElementById('result');

// 將所有模板圖像收集到陣列
const templates = [
    document.getElementById('template1'),
    document.getElementById('template2'),
    document.getElementById('template3'),
    document.getElementById('template4'),
    document.getElementById('template5'),
    document.getElementById('template6'),
    document.getElementById('template7'),
];

// 等 OpenCV.js 載入完成
cv['onRuntimeInitialized'] = () => {
    console.log("OpenCV.js 已準備好");
    result.innerText = "✅ OpenCV.js 載入完成，正在啟動相機...";
    startCamera();
};

// 開啟相機
async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        video.srcObject = stream;
        result.innerText = "✅ 相機已啟動，準備拍照辨識";
    } catch (err) {
        console.error(err);
        result.innerText = "❌ 無法開啟相機：" + err;
    }
}

// 拍照 + 多模板辨識
snap.addEventListener('click', () => {
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = canvas.toDataURL('image/png');

    // 確保所有模板都已載入
    for (let t of templates) {
        if (!t.complete) {
            alert("模板圖尚未載入，請稍候再試");
            return;
        }
    }

    recognizeImageMultiTemplate(imageData);
});

// 多模板辨識函式
function recognizeImageMultiTemplate(imageData) {
    let img = new Image();
    img.src = imageData;
    img.onload = () => {
        let src = cv.imread(img);
        let srcGray = new cv.Mat();
        cv.cvtColor(src, srcGray, cv.COLOR_RGBA2GRAY);

        let success = false;

        for (let t of templates) {
            let template = cv.imread(t);
            let templateGray = new cv.Mat();
            cv.cvtColor(template, templateGray, cv.COLOR_RGBA2GRAY);

            let dst = new cv.Mat();
            cv.matchTemplate(srcGray, templateGray, dst, cv.TM_CCOEFF_NORMED);
            let maxVal = cv.minMaxLoc(dst).maxVal;
            console.log(t.id + " 相似度：" + maxVal);

            if (maxVal > 0.7) { // 任一模板比對成功即可
                success = true;
                dst.delete(); template.delete(); templateGray.delete();
                break;
            }

            dst.delete(); template.delete(); templateGray.delete();
        }

        result.innerText = success ? "✅ 辨識成功！" : "❌ 未辨識到指定圖案";

        src.delete(); srcGray.delete();
    };
}



