class VoiceCapture extends AudioWorkletProcessor {
  process(inputs) {
    if (inputs[0]?.[0]) this.port.postMessage({ frame: currentFrame, samples: inputs[0][0] })
    return true
  }
}
registerProcessor('voice-capture', VoiceCapture)
