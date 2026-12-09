from common import train_and_save

if __name__ == "__main__":
    train_and_save(
        data_file="Autism-Adolescent-Data.arff",
        model_out="models/adolescent_model.pkl",
        report_out="models/adolescent_report.json",
    )
