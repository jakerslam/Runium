"""Reference tokenizer comparison. Requires the Python tokenizers package."""
import json
import sys
import urllib.request
from tokenizers import Tokenizer

samples = json.load(sys.stdin)
models = {
    "starcoder": ("bigcode/tiny_starcoder_py", "onnx-community/tiny_starcoder_py-ONNX", "9ae1629f0d52e8e9a54b89a748cab0b749e3c54c"),
    "qwen": ("Qwen/Qwen2.5-Coder-0.5B", "onnx-community/Qwen2.5-Coder-0.5B-ONNX", "c0bbc5c5a8c86c9aa4e2e6e3cbd23219042b2351"),
    "smol": ("HuggingFaceTB/SmolLM2-135M", "onnx-community/SmolLM2-135M-ONNX", "d0ae6834f1df45e0e95b5fdae95e536f9ca7cd3f"),
}
result = {}
for name, (official, onnx, revision) in models.items():
    result[name] = {}
    for kind, repo, rev in [("official", official, "main"), ("onnx", onnx, revision)]:
        url = f"https://huggingface.co/{repo}/resolve/{rev}/tokenizer.json"
        with urllib.request.urlopen(url, timeout=45) as response:
            data = json.load(response)
        tokenizer = Tokenizer.from_str(json.dumps(data))
        rows = []
        for sample in samples:
            ids = tokenizer.encode(sample, add_special_tokens=False).ids
            rows.append({"ids": ids, "decoded": tokenizer.decode(ids, skip_special_tokens=False)})
        result[name][kind] = rows
        if kind == "official":
            result[name]["specialTokens"] = [t["content"] for t in data.get("added_tokens", []) if "fim" in t["content"].lower()][:20]
print(json.dumps(result))
