# Third-party assets

- BGE-small-zh-v1.5 originates from [BAAI](https://huggingface.co/BAAI/bge-small-zh-v1.5). The original model is marked MIT at the [verified BAAI revision](https://huggingface.co/BAAI/bge-small-zh-v1.5/tree/7999e1d3359715c523056ef9478215996d62a620). The int8 ONNX export and tokenizer use the [pinned Xenova revision](https://huggingface.co/Xenova/bge-small-zh-v1.5/tree/75c43b069aac4d136ba6bc1122f995fedcfd2781). Model SHA-256: `15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc`. Tokenizer SHA-256: `48cea5d44424912a6fd1ea647bf4fe50b55ab8b1e5879c3275f80e339e8fae26`. See `bge/LICENSE`.
- ONNX Runtime Web WASM artifacts are unchanged files from Microsoft [onnxruntime-web 1.23.2](https://www.npmjs.com/package/onnxruntime-web/v/1.23.2). The npm tarball was checked against its published SHA-512 integrity. See `ort/LICENSE` and `ort/ThirdPartyNotices.txt`.

No downloads are performed at runtime.
