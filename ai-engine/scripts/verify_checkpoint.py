import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.models.model_loader import load_verified_model


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify checkpoint SHA-256 & loadability")
    parser.add_argument("--checkpoint", type=str, required=True)
    args = parser.parse_args()

    _, meta = load_verified_model(args.checkpoint)
    print(
        json.dumps(
            {
                "verified": True,
                "modelId": meta.modelId if hasattr(meta, "modelId") else meta.model_id,
                "algorithm": meta.algorithm,
                "sha256": meta.sha256,
                "artifactBytes": meta.artifact_bytes,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
