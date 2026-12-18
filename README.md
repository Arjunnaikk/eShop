# EShoppingZone: Product & Cart Microservices

Backend microservices built with:
* **Spring Boot 4.1.1**
* **Java 21 (LTS)**
* **Maven**
* **MySQL**

---

## 1. Prerequisites & MySQL Setup

Ensure MySQL is running on `localhost:3306`.
Execute the following SQL commands in MySQL (or let Spring Boot create them automatically via `createDatabaseIfNotExist=true`):

```sql
CREATE DATABASE IF NOT EXISTS eshop_product_db;
CREATE DATABASE IF NOT EXISTS eshop_cart_db;
```

> **MySQL Credentials**:
> Check and update `spring.datasource.username` and `spring.datasource.password` in:
> * `product-service/src/main/resources/application.properties`
> * `cart-service/src/main/resources/application.properties`
> Default values are configured as `username=root` and `password=password`.

---

## 2. Microservice Ports & Swagger UI

| Service | Port | Database | Swagger UI URL |
| :--- | :--- | :--- | :--- |
| **Product Service** | `8082` | `eshop_product_db` | http://localhost:8082/swagger-ui.html |
| **Cart Service** | `8083` | `eshop_cart_db` | http://localhost:8083/swagger-ui.html |

---

## 3. Running the Microservices

In two separate terminal windows:

### Terminal 1: Run Product Service
```bash
cd product-service
mvn spring-boot:run
```

### Terminal 2: Run Cart Service
```bash
cd cart-service
mvn spring-boot:run
```

---

## 4. Sample Endpoints & cURL Testing

### 4.1. Product Service Endpoints (`:8082`)

#### Create a Product (Merchant)
```bash
curl -X POST http://localhost:8082/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Mechanical Keyboard",
    "description": "RGB mechanical gaming keyboard with blue switches",
    "category": "electronics",
    "price": 89.99,
    "stockQuantity": 25,
    "merchantId": 1
  }'
```

#### Browse All Products
```bash
curl http://localhost:8082/api/products
```

#### Filter Products by Category
```bash
curl "http://localhost:8082/api/products?category=electronics"
```

#### Get Single Product by ID
```bash
curl http://localhost:8082/api/products/1
```

#### Update Product
```bash
curl -X PUT http://localhost:8082/api/products/1 \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Mechanical Keyboard - Pro Edition",
    "description": "Upgraded mechanical keyboard with brown switches",
    "category": "electronics",
    "price": 99.99,
    "stockQuantity": 30,
    "merchantId": 1
  }'
```

---

### 4.2. Cart Service Endpoints (`:8083`)

#### Add Product to Cart
*(Cart Service automatically calls Product Service to verify name, price, and stock quantity)*
```bash
curl -X POST http://localhost:8083/api/cart \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 101,
    "productId": 1,
    "quantity": 2
  }'
```

#### View User Cart & Total
```bash
curl "http://localhost:8083/api/cart?userId=101"
```

#### Update Item Quantity in Cart
```bash
curl -X PUT "http://localhost:8083/api/cart/1?userId=101" \
  -H "Content-Type: application/json" \
  -d '{
    "quantity": 3
  }'
```

#### Remove Single Product from Cart
```bash
curl -X DELETE "http://localhost:8083/api/cart/1?userId=101"
```

#### Clear Entire Cart
```bash
curl -X DELETE "http://localhost:8083/api/cart/clear?userId=101"
```

---

## 5. Standard Error Handling
Responses conform strictly to the required specification format:
```json
{
  "timestamp": "2026-10-15T12:30:00Z",
  "status": 404,
  "error": "Not Found",
  "message": "Product not found with id: 99",
  "path": "/api/products/99"
}
```
