import MasterDirectory from "./MasterDirectory";

export default function PaymentMode() {
  return (
    <MasterDirectory
      title="Payment Mode"
      description="Maintain supported billing and payment methods."
      storageKey="me_master_payment_modes"
      fields={[
        {
          name: "code",
          label: "Payment Code",
          required: true
        },
        {
          name: "name",
          label: "Payment Name",
          required: true
        },
        {
          name: "type",
          label: "Payment Type",
          required: true,
          options: [
            "Cash", "Credit", "UPI", "Bank Transfer",
            "Card", "COD", "Cheque", "Wallet"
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
