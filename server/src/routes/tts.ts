import express from 'express';
// @ts-ignore
import { KokoroTTS } from 'kokoro-js';
import wavefileDefault from 'wavefile';
const { WaveFile } = wavefileDefault as any;

const router = express.Router();

let synthesizer: any = null;
let isInitializing = false;

async function getSynthesizer() {
    if (synthesizer) return synthesizer;
    
    if (isInitializing) {
        // Simple polling wait if multiple requests hit concurrently while downloading
        while (isInitializing) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        return synthesizer;
    }

    try {
        isInitializing = true;
        console.log('⏳ Initializing Kokoro TTS Model (~280MB on first run)...');
        synthesizer = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
            dtype: "fp32", 
        });
        console.log('✅ Kokoro TTS Model initialized.');
    } catch (e) {
        console.error('❌ Failed to initialize Kokoro', e);
    } finally {
        isInitializing = false;
    }
    
    return synthesizer;
}

// Background init to avoid delay on first API call
getSynthesizer().catch(console.error);

router.get('/', async (req, res) => {
    try {
        const text = req.query.text as string;
        // Default to German voice if voice is not provided because this is a German app
        const voice = req.query.voice as string || 'af_bella';
        
        if (!text) {
            return res.status(400).send('Missing text parameter');
        }

        const tts = await getSynthesizer();
        if (!tts) {
            return res.status(500).send('TTS Engine unavailable');
        }

        const result = await tts.generate(text, {
            voice,
        });

        // result.audio is Float32Array
        // result.sampling_rate is likely 24000
        const wav = new WaveFile();
        
        // Kokoro outputs mono audio stream
        wav.fromScratch(1, result.sampling_rate, '32f', result.audio);
        const buffer = wav.toBuffer();

        res.set({
            'Content-Type': 'audio/wav',
            'Content-Length': buffer.length
        });
        res.send(Buffer.from(buffer));
        
    } catch (error) {
        console.error('TTS Generation error:', error);
        res.status(500).send('Error generating TTS audio');
    }
});

export default router;
