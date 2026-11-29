import MasterDirectory from "./MasterDirectory";

export default function PincodeMaster() {
  return (
    <MasterDirectory
      title="Pincode Master"
      description="Maintain pincode, city and state records."
      storageKey="me_master_pincodes"
      fields={[
        {
          name: "pincode",
          label: "Pincode",
          required: true,
          pattern: "^[1-9][0-9]{5}$",
          maxLength: 6,
          inputMode: "numeric"
        },
        {
          name: "city",
          label: "City",
          required: true
        },
        {
          name: "state",
          label: "State",
          required: true
        },
        {
          name: "district",
          label: "District"
        },
        {
          name: "zone",
          label: "Zone"
        },
        {
          name: "serviceability",
          label: "Serviceability",
          required: true,
          options: ["Serviceable", "Non Serviceable"]
        }
      ]}
    />
  );
}
