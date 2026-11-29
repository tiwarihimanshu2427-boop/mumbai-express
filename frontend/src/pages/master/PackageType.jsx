import MasterDirectory from "./MasterDirectory";

export default function PackageType() {
  return (
    <MasterDirectory
      title="Package Type"
      description="Configure shipment packaging categories."
      storageKey="me_master_package_types"
      fields={[
        {
          name: "code",
          label: "Package Code",
          required: true
        },
        {
          name: "name",
          label: "Package Name",
          required: true
        },
        {
          name: "category",
          label: "Category",
          required: true,
          options: [
            "Document", "Non Document",
            "Parcel", "Box", "Envelope", "Other"
          ]
        },
        {
          name: "description",
          label: "Description"
        }
      ]}
    />
  );
}
