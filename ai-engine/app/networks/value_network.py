def describe_value_head(net_arch: list[int] | None = None) -> dict[str, object]:
    arch = net_arch or [128, 128]
    return {
        "inputDim": 128,
        "hiddenLayers": list(arch),
        "outputDim": 1,
        "activation": "Tanh/ReLU (SB3 MlpExtractor)",
    }
