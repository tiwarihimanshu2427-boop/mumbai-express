import MasterDirectory from "./MasterDirectory";

export default function ZoneMaster() {
  return (
    <MasterDirectory
      title="Zone Master"
      description="Manage delivery zones and regional coverage."
      storageKey="me_master_zones"
      fields={[
        {
          name: "code",
          label: "Zone Code",
          required: true
        },
        {
          name: "name",
          label: "Zone Name",
          required: true
        },
        {
          name: "region",
          label: "Region",
          required: true,
          options: [
            "North", "South", "East", "West",
            "Central", "North East", "Pan India",
            "International"
          ]
        },
        {
          name: "states",
          label: "Covered States"
        },
        {
          name: "description",
          label: "Description"
        }
      ]}
    />
  );
}
