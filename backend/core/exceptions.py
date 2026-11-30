"""Shared training lifecycle exceptions without importing the PyTorch engine."""


class TrainingStopped(Exception):
    """Raised when a queued or running training job is stopped by its owner."""
