const canvas = document.getElementById("waveCanvas");
const ctx = canvas.getContext("2d");

const amplitudeSlider = document.getElementById("amplitude");
const speedSlider = document.getElementById("speed");
const dampingSlider = document.getElementById("damping");

const pulseBtn = document.getElementById("pulseBtn");

const showRuler = document.getElementById("showRuler");
const helpEl = document.getElementById("help");

let pulses = [];


function clamp(value, min, max){
    return Math.max(min, Math.min(max, value));
}

// Sound effects API
let audioCtx = null;
let lastPluckAt = 0;

function ensureAudio(){
    if(audioCtx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if(!AudioContextClass) return;
    audioCtx = new AudioContextClass();
}

function playPluckSound(intensity = 1){
    // Prevent audio spam 
    const now = performance.now();
    if(now - lastPluckAt < 60) return;
    lastPluckAt = now;

    ensureAudio();
    if(!audioCtx) return;

    
    if(audioCtx.state === "suspended"){
        audioCtx.resume().catch(() => {});
    }

    
    const amp = clamp(Math.abs(intensity), 0, 1);

    const t0 = audioCtx.currentTime;

    
    
    const bufferSize = 2 * audioCtx.sampleRate;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for(let i = 0; i < bufferSize; i++){
        output[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;

    const noiseFilter = audioCtx.createBiquadFilter();
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 1400 + amp * 1200;
    noiseFilter.Q.value = 0.7;

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, t0);
    noiseGain.gain.exponentialRampToValueAtTime(0.35 * amp + 0.08, t0 + 0.01);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);


    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);

    
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220 + amp * 220, t0);

    const oscGain = audioCtx.createGain();
    oscGain.gain.setValueAtTime(0.0001, t0);
    oscGain.gain.exponentialRampToValueAtTime(0.12 * amp + 0.01, t0 + 0.005);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);

    osc.connect(oscGain);
    oscGain.connect(audioCtx.destination);

    noise.start(t0);
    noise.stop(t0 + 0.11);

    osc.start(t0);
    osc.stop(t0 + 0.23);
}






function canvasPointToModel(e){
    const rect = canvas.getBoundingClientRect();
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

canvas.addEventListener("click", (e) => {
    const { x, y } = canvasPointToModel(e);

    const centerY = canvas.height / 2;
    const ampFromClick = centerY - y; 

    if(!Number.isFinite(ampFromClick)) return;

    const ampVal = clamp(ampFromClick, -canvas.height, canvas.height);

    pulses.push({
        x: clamp(x, 0, canvas.width),
        amp: ampVal,
        speed: parseFloat(speedSlider.value),
        width: 80,
        damping: parseFloat(dampingSlider.value)
    });

    
    playPluckSound(Math.abs(ampVal) / canvas.height);

    if(pulses.length > 25){
        pulses.shift();
    }
});





pulseBtn.addEventListener("click", () => {
    
    const ampVal = parseFloat(amplitudeSlider.value);
    pulses.push({
        x: 0,
        amp: ampVal,
        speed: parseFloat(speedSlider.value),
        width: 80,
        damping: parseFloat(dampingSlider.value)
    });

    
    playPluckSound(Math.abs(ampVal) / canvas.height);

    if(pulses.length > 25){
        pulses.shift();
    }
});




function drawString() {

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const centerY = canvas.height / 2;

    ctx.beginPath();

    for(let x = 0; x < canvas.width; x++){

        let y = centerY;

        pulses.forEach(pulse => {

            const dx = x - pulse.x;

            y -= pulse.amp *
                 Math.exp(-(dx * dx) / (2 * pulse.width * pulse.width));

        });

        if(x === 0){

            ctx.moveTo(x, y);

        } else {

            ctx.lineTo(x, y);

        }
    }

    

    ctx.strokeStyle = "#00ffff";

    ctx.shadowColor = "#00ffff";

    ctx.shadowBlur = 20;

    ctx.lineWidth = 4;

    ctx.stroke();

    

    ctx.fillStyle = "black";

    ctx.fillRect(canvas.width - 20, centerY - 80, 20, 160);

    
    if(showRuler && showRuler.checked){
        const inchTotal = 12;
        const tickMajorEveryIn = 1;      
        const tickMinorEveryIn = 0.25;  

        const pxPerIn = canvas.width / inchTotal;

        const xRulerHeight = Math.min(22, canvas.height * 0.08);
        const yRulerWidth = Math.min(42, canvas.width * 0.08);

        
        ctx.save();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(0,255,255,0.10)";

        for(let inch = 0; inch <= inchTotal + 1e-6; inch += tickMinorEveryIn){
            const x = inch * pxPerIn;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, xRulerHeight);
            ctx.stroke();

            const y = canvas.height - inch * pxPerIn;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(yRulerWidth, y);
            ctx.stroke();
        }
        ctx.restore();

        
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.fillStyle = "#00ffff";
        ctx.font = "12px Orbitron";

        for(let inch = 0; inch <= inchTotal + 1e-6; inch += tickMinorEveryIn){
            const x = inch * pxPerIn;
            const isMajor = Math.abs(inch % tickMajorEveryIn) < 1e-6;


            
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, isMajor ? xRulerHeight : xRulerHeight * 0.65);
            ctx.lineWidth = isMajor ? 1.2 : 1;
            ctx.stroke();

            if(isMajor && inch >= 1){
                ctx.fillText(String(Math.round(inch)) + "in", x + 3, 14);
            }

            
            const y = canvas.height - inch * pxPerIn;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(isMajor ? yRulerWidth : yRulerWidth * 0.65, y);
            ctx.lineWidth = isMajor ? 1.2 : 1;
            ctx.stroke();

            if(isMajor && inch >= 1){
                ctx.fillText(String(Math.round(inch)) + "in", 6, y - 4);
            }
        }
    }




}



function update() {

    
    const dampingVal = clamp(parseFloat(dampingSlider.value) || 0, 0, 0.2);


    pulses.forEach(pulse => {
        pulse.x += pulse.speed;


       
        if(pulse.x > canvas.width - 40){
            
            pulse.x = canvas.width - 40;
            pulse.speed *= -1;
        }

        
        if(pulse.x < 0){
            pulse.x = 0;
            pulse.speed *= -1;
        }

        
        pulse.damping = clamp(pulse.damping, 0, 0.2);
        pulse.amp *= (1 - pulse.damping);

    });

    
    pulses = pulses.filter(p => Math.abs(p.amp) > 0.03);


    drawString();

    requestAnimationFrame(update);

}

update();