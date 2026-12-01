"""Regenerate hurricane model data from model_data/. """

from prepare_model_data import prepare


if __name__ == "__main__":
    prepare("hurricane", "hurricane_eal_by_county.csv")
