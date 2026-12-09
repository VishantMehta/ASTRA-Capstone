from common import train_and_save

if __name__ == "__main__":
    train_and_save(
        data_file="Autism-Child-Data.arff",
        model_out="models/child_model.pkl",
        report_out="models/child_report.json",
    )
