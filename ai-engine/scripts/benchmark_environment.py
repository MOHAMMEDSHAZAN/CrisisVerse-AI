import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.evaluation.benchmark_runner import run_environment_benchmarks


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark CrisisVerseEnv throughput & latency")
    parser.add_argument("--steps", type=int, default=500)
    parser.add_argument("--output", type=str, default="artifacts/rl/environment_benchmarks.json")
    args = parser.parse_args()

    result = run_environment_benchmarks(num_steps=args.steps, output_path=args.output)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
