# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["kokoro-onnx==0.4.9", "soundfile==0.13.1"]
# ///
"""Generate AgentDay's cast dialogue locally with the four assigned Kokoro voices."""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
from urllib.request import urlopen
import shutil
import onnxruntime as ort
import soundfile
from kokoro_onnx import Kokoro

cache = Path(os.getenv("AGENTDAY_VOICE_CACHE", Path(__file__).resolve().parents[1] / ".data" / "voice"))
cache.mkdir(parents=True, exist_ok=True)
base = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
checksums = {
    "kokoro-v1.0.onnx": "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}

def asset(name):
    path = cache / name
    if not path.is_file():
        with tempfile.NamedTemporaryFile(dir=cache, delete=False) as tmp:
            try:
                with urlopen(base + name, timeout=120) as response:
                    shutil.copyfileobj(response, tmp)
                tmp.flush()
                with open(tmp.name, "rb") as downloaded:
                    if hashlib.file_digest(downloaded, "sha256").hexdigest() != checksums[name]:
                        raise ValueError(f"Unexpected checksum for {name}")
                os.replace(tmp.name, path)
            finally:
                Path(tmp.name).unlink(missing_ok=True)
    return str(path)

options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
ort.set_seed(17)
voice = None
clips = cache / "cast-v2"
clips.mkdir(exist_ok=True)
plan = Path(sys.argv[1])
durations = []
for card in json.loads(plan.read_text()):
    key = hashlib.sha256((card["voice"] + "\0" + card["text"]).encode()).hexdigest()
    clip = clips / (key + ".wav")
    if not clip.exists():
        if voice is None:
            session = ort.InferenceSession(asset("kokoro-v1.0.onnx"), sess_options=options, providers=["CPUExecutionProvider"])
            voice = Kokoro.from_session(session, asset("voices-v1.0.bin"))
        samples, rate = voice.create(card["text"], voice=card["voice"], speed=1.0, lang="en-us")
        with tempfile.NamedTemporaryFile(dir=clips, suffix=".wav", delete=False) as tmp:
            temp = Path(tmp.name)
        try:
            soundfile.write(temp, samples, rate, subtype="PCM_16")
            os.replace(temp, clip)
        finally:
            temp.unlink(missing_ok=True)
    shutil.copyfile(clip, card["path"])
    durations.append(soundfile.info(clip).duration)
plan.with_suffix(".durations.json").write_text(json.dumps(durations))
