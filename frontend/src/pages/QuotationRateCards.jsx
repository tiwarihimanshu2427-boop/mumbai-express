import { useState } from "react";
import { Plus, Trash2, Printer, FileText } from "lucide-react";

function makeCard(title, columns) {
  return {
    id: crypto.randomUUID(),
    title,
    columns,
    rows: [columns.map(() => "")]
  };
}

function initialCards() {
  return [
    makeCard("PAN INDIA DISPATCH", [
      "Weight From (kg)",
      "Weight To (kg)",
      "Base Rate (INR)"
    ]),
    makeCard("MAIL MERGE AND PRINTING", [
      "Description",
      "Printing Type",
      "Rate (INR)"
    ]),
    makeCard("SERVICE & HANDLING CHARGES", [
      "Service Description",
      "Unit",
      "Rate (INR)"
    ])
  ];
}

export default function QuotationRateCards({
  form,
  items,
  setForm,
  onPrint
}) {
  const [cards, setCards] = useState(initialCards);
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [customer, setCustomer] = useState("");

  const customers = Array.from(
    new Map(
      items.filter(q => q.customerName).map(q => [
        q.customerName + "|" + q.customerPhone,
        q
      ])
    ).values()
  );

  function selectCustomer(value) {
    setCustomer(value);

    if (!value) return;

    const q = customers.find(
      item => String(item.id) === value
    );

    if (!q) return;

    setForm(old => ({
      ...old,
      customerName: q.customerName || "",
      customerEmail: q.customerEmail || "",
      customerPhone: q.customerPhone || ""
    }));

    setGstin("");
    setAddress("");
  }

  function modify(id, updater) {
    setCards(old => old.map(card =>
      card.id === id ? updater(card) : card
    ));
  }

  function addCard() {
    setCards(old => [
      ...old,
      makeCard("NEW RATE CARD", [
        "Description",
        "Unit",
        "Rate (INR)"
      ])
    ]);
  }

  function removeCard(id) {
    if (!window.confirm("Remove this rate card?")) return;

    setCards(old => old.filter(card => card.id !== id));
  }

  function addRow(id) {
    modify(id, card => ({
      ...card,
      rows: [
        ...card.rows,
        card.columns.map(() => "")
      ]
    }));
  }

  function removeRow(id, index) {
    modify(id, card => ({
      ...card,
      rows: card.rows.filter((_, i) => i !== index)
    }));
  }

  function addColumn(id) {
    modify(id, card => ({
      ...card,
      columns: [...card.columns, "New Column"],
      rows: card.rows.map(row => [...row, ""])
    }));
  }

  function removeColumn(id, index) {
    modify(id, card => ({
      ...card,
      columns: card.columns.filter((_, i) => i !== index),
      rows: card.rows.map(row =>
        row.filter((_, i) => i !== index)
      )
    }));
  }

  function updateHeading(id, index, value) {
    modify(id, card => ({
      ...card,
      columns: card.columns.map((column, i) =>
        i === index ? value : column
      )
    }));
  }

  function updateCell(id, rowIndex, colIndex, value) {
    modify(id, card => ({
      ...card,
      rows: card.rows.map((row, r) =>
        r === rowIndex
          ? row.map((cell, c) =>
              c === colIndex ? value : cell
            )
          : row
      )
    }));
  }

  function printCards() {
    if (!form.customerName.trim()) {
      alert("Enter recipient name first.");
      return;
    }

    if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
      alert("Enter a valid 15-character GSTIN.");
      return;
    }

    if (form.validUntil && form.validUntil < form.date) {
      alert("Check quotation validity date.");
      return;
    }

    const activeCards = cards.map(card => ({
      ...card,
      rows: card.rows.filter(row =>
        row.some(cell => cell.trim())
      )
    })).filter(card => card.rows.length);

    if (!activeCards.length) {
      alert("Enter at least one rate card row.");
      return;
    }

    if (activeCards.some(card =>
      !card.title.trim() ||
      card.columns.some(column => !column.trim())
    )) {
      alert("Enter all rate card headings.");
      return;
    }

    onPrint({
      ...form,
      quotationNo: form.quotationNo || "DRAFT",
      gstin,
      customerAddress: address,
      rateCards: activeCards,
      rateCardPreview: true
    });
  }

  return (
    <>
      <section className="mq-section">
        <div className="mqr-heading">
          <FileText size={20} />
          <h3>Recipient Details</h3>
        </div>

        <div className="mq-grid">
          <label className="full">
            <span>Select Previous Customer</span>
            <select
              value={customer}
              onChange={e => selectCustomer(e.target.value)}
            >
              <option value="">Enter customer manually</option>

              {customers.map(q => (
                <option key={q.id} value={q.id}>
                  {q.customerName} - {q.customerPhone}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>GSTIN</span>
            <input
              value={gstin}
              maxLength={15}
              placeholder="Customer GST number"
              onChange={e =>
                setGstin(e.target.value.toUpperCase())
              }
            />
          </label>

          <label className="full">
            <span>Billing Address</span>
            <textarea
              value={address}
              placeholder="Enter customer address"
              onChange={e => setAddress(e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="mq-section mqr-section">
        <div className="mqr-top">
          <div>
            <h3>Dynamic Rate Cards</h3>
            <p>Create custom commercial rate tables.</p>
          </div>

          <button
            type="button"
            className="mq-primary"
            onClick={addCard}
          >
            <Plus size={16} /> Add Rate Card
          </button>
        </div>

        {cards.map((card, index) => (
          <article className="mqr-card" key={card.id}>
            <div className="mqr-card-head">
              <span>RATE CARD {index + 1}</span>

              <input
                aria-label="Rate card title"
                value={card.title}
                onChange={e => modify(card.id, old => ({
                  ...old,
                  title: e.target.value
                }))}
              />

              <button
                type="button"
                className="mqr-delete"
                onClick={() => removeCard(card.id)}
                title="Remove rate card"
              >
                <Trash2 size={17} />
              </button>
            </div>

            <div className="mqr-table-wrap">
              <table className="mqr-table">
                <thead>
                  <tr>
                    {card.columns.map((column, c) => (
                      <th key={c}>
                        <div className="mqr-column">
                          <input
                            aria-label={`Column ${c + 1}`}
                            value={column}
                            onChange={e => updateHeading(
                              card.id, c, e.target.value
                            )}
                          />

                          <button
                            type="button"
                            disabled={card.columns.length <= 1}
                            onClick={() =>
                              removeColumn(card.id, c)
                            }
                            title="Remove column"
                          >
                            ×
                          </button>
                        </div>
                      </th>
                    ))}
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {card.rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, c) => (
                        <td key={c}>
                          <input
                            aria-label={`Row ${r + 1}, column ${c + 1}`}
                            value={cell}
                            placeholder="Enter value"
                            onChange={e => updateCell(
                              card.id, r, c, e.target.value
                            )}
                          />
                        </td>
                      ))}

                      <td>
                        <button
                          type="button"
                          className="mqr-delete"
                          onClick={() => removeRow(card.id, r)}
                          title="Remove row"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mqr-card-actions">
              <button
                type="button"
                className="mq-secondary"
                onClick={() => addRow(card.id)}
              >
                <Plus size={15} /> Add Row
              </button>

              <button
                type="button"
                className="mq-secondary"
                onClick={() => addColumn(card.id)}
              >
                <Plus size={15} /> Add Column
              </button>
            </div>
          </article>
        ))}

        <div className="mqr-bottom">
          <p>
            Custom cards are print-preview only.
            Save Quotation stores existing shipment fields.
            Export your custom cards as PDF before closing.
          </p>

          <button
            type="button"
            className="mq-primary"
            onClick={printCards}
          >
            <Printer size={17} /> Print Rate Cards / PDF
          </button>
        </div>
      </section>
    </>
  );
}
