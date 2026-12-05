package inventory

import (
	"testing"

	"github.com/google/uuid"
)

func TestValidateTransferLines(t *testing.T) {
	valid := []TransferLine{{ProductID: uuid.New(), Quantity: 2}}
	if err := ValidateTransferLines(valid); err != nil {
		t.Fatalf("valid transfer rejected: %v", err)
	}
	if err := ValidateTransferLines([]TransferLine{{ProductID: uuid.Nil, Quantity: 1}}); err == nil {
		t.Fatal("expected invalid product to be rejected")
	}
}

func TestValidateStocktakeLines(t *testing.T) {
	if err := ValidateStocktakeLines([]StocktakeLine{{ProductID: uuid.New(), CountedQuantity: 0}}); err != nil {
		t.Fatalf("zero stock count should be valid: %v", err)
	}
	if err := ValidateStocktakeLines([]StocktakeLine{{ProductID: uuid.New(), CountedQuantity: -1}}); err == nil {
		t.Fatal("negative stock count should be rejected")
	}
}

func TestValidatePurchaseOrderLines(t *testing.T) {
	if err := ValidatePurchaseOrderLines(nil); err == nil {
		t.Fatal("empty purchase order should be rejected")
	}
	if err := ValidatePurchaseOrderLines([]PurchaseOrderLine{{ProductID: uuid.New(), Quantity: 1}}); err != nil {
		t.Fatalf("valid purchase order rejected: %v", err)
	}
}
