package inventory

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
)

func withInventoryContext(handler fiber.Handler) fiber.Handler {
	return func(c *fiber.Ctx) error {
		c.Locals("business_id", uuid.New())
		c.Locals("user_id", uuid.New())
		c.Locals("branch_id", uuid.New())
		return handler(c)
	}
}

func TestCreateTransferRejectsInvalidPayloadBeforeDatabase(t *testing.T) {
	app := fiber.New()
	app.Post("/stock-transfers", withInventoryContext(CreateTransfer))
	request := httptest.NewRequest("POST", "/stock-transfers", strings.NewReader("{}"))
	request.Header.Set("Content-Type", "application/json")
	response, err := app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400, got %d", response.StatusCode)
	}
}

func TestCreateStocktakeRejectsEmptyItems(t *testing.T) {
	app := fiber.New()
	app.Post("/stock-opnames", withInventoryContext(CreateStocktake))
	request := httptest.NewRequest("POST", "/stock-opnames", strings.NewReader(`{"items":[]}`))
	request.Header.Set("Content-Type", "application/json")
	response, err := app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400, got %d", response.StatusCode)
	}
}

func TestCreatePurchaseOrderRejectsMissingBranchAndItems(t *testing.T) {
	app := fiber.New()
	app.Post("/purchase-orders", withInventoryContext(CreatePurchaseOrder))
	request := httptest.NewRequest("POST", "/purchase-orders", strings.NewReader("{}"))
	request.Header.Set("Content-Type", "application/json")
	response, err := app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400, got %d", response.StatusCode)
	}
}
