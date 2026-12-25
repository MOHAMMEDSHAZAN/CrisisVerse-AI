import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scripts.evaluate_models import main as eval_main

if __name__ == "__main__":
    eval_main()
    _ = json.dumps({"status": "comparison_complete"})
