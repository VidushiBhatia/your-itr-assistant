def test_phase_zero_layout():
    from pathlib import Path

    root = Path(__file__).resolve().parents[1]

    required = [
        "docs/PLAN.md",
        "docs/ARCHITECTURE.md",
        "docs/PRIVACY_SECURITY.md",
        "docs/PDF_SPECS.md",
        "docs/TAX_RULES_SPEC.md",
        "data/README.md",
        "reference/README.md",
        "tests/fixtures/README.md",
    ]
    assert all((root / path).is_file() for path in required)
