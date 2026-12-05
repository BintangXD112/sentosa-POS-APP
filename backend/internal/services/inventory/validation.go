package inventory

import (
	"errors"

	"github.com/google/uuid"
)

type TransferLine struct {
	ProductID uuid.UUID
	Quantity  int
}

type StocktakeLine struct {
	ProductID       uuid.UUID
	CountedQuantity int
}

type PurchaseOrderLine struct {
	ProductID uuid.UUID
	Quantity  int
}

func ValidateTransferLines(lines []TransferLine) error {
	if len(lines) == 0 {
		return errors.New("Cabang tujuan berbeda dan minimal satu barang wajib dipilih")
	}
	for _, line := range lines {
		if line.ProductID == uuid.Nil || line.Quantity <= 0 {
			return errors.New("Item transfer tidak valid")
		}
	}
	return nil
}

func ValidateStocktakeLines(lines []StocktakeLine) error {
	if len(lines) == 0 {
		return errors.New("Minimal satu barang harus dihitung")
	}
	for _, line := range lines {
		if line.ProductID == uuid.Nil || line.CountedQuantity < 0 {
			return errors.New("Data hitung tidak valid")
		}
	}
	return nil
}

func ValidatePurchaseOrderLines(lines []PurchaseOrderLine) error {
	if len(lines) == 0 {
		return errors.New("Cabang dan minimal satu barang wajib diisi")
	}
	for _, line := range lines {
		if line.ProductID == uuid.Nil || line.Quantity <= 0 {
			return errors.New("Item purchase order tidak valid")
		}
	}
	return nil
}
