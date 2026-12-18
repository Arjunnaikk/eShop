# ==============================================================================
# ESHOP MULTI-USER DUMMY DATA SEEDER
# Creates 3 Merchants, 9 Customers (New, Regular, Silver, Gold), 24 Products,
# and sample Orders (CONFIRMED, PENDING, CANCELLED) via API Gateway (port 8080).
# Password for all accounts: Password@123
# ==============================================================================

$ErrorActionPreference = "Stop"
$GatewayUrl = "http://localhost:8080"
$DefaultPassword = "Password@123"

function Invoke-EshopApi {
    param(
        [string]$Method,
        [string]$Path,
        [object]$Body = $null,
        [string]$Token = $null,
        [string]$ClientIp = "10.0.0.1"
    )

    $headers = @{
        "X-Forwarded-For" = $ClientIp
        "Idempotency-Key" = [guid]::NewGuid().ToString()
    }
    if ($Token) {
        $headers["Authorization"] = "Bearer $Token"
    }

    $params = @{
        Method          = $Method
        Uri             = "$GatewayUrl$Path"
        Headers         = $headers
        ContentType     = "application/json"
        UseBasicParsing = $true
    }
    if ($null -ne $Body) {
        $params["Body"] = ($Body | ConvertTo-Json -Depth 5)
    }

    return Invoke-RestMethod @params
}

function Register-Or-Login {
    param(
        [string]$Name,
        [string]$Email,
        [string]$Role,
        [string]$Phone,
        [string]$Address,
        [string]$ClientIp
    )

    $regBody = @{
        name     = $Name
        email    = $Email
        password = $DefaultPassword
        role     = $Role
    }
    if ($Phone) { $regBody["phoneNumber"] = $Phone }
    if ($Address) { $regBody["address"] = $Address }

    try {
        $res = Invoke-EshopApi -Method "POST" -Path "/api/users/register" -Body $regBody -ClientIp $ClientIp
        Write-Host "[+] Registered $Role : $Email (userId=$($res.userId))" -ForegroundColor Green
        return $res
    } catch {
        $status = $_.Exception.Response.StatusCode.value__
        if ($status -eq 409 -or $status -eq 500) {
            $loginBody = @{ email = $Email; password = $DefaultPassword }
            $res = Invoke-EshopApi -Method "POST" -Path "/api/users/login" -Body $loginBody -ClientIp $ClientIp
            Write-Host "[=] Existing $Role : $Email (userId=$($res.userId))" -ForegroundColor Yellow
            return $res
        }
        throw
    }
}

Write-Host "`n=== 1. Checking API Gateway ($GatewayUrl) ===" -ForegroundColor Cyan
try {
    $null = Invoke-RestMethod -Uri "$GatewayUrl/api/products" -Method "GET" -UseBasicParsing
} catch {
    Write-Host "ERROR: API Gateway is not reachable at $GatewayUrl. Please start Eureka, Gateway, and Microservices first." -ForegroundColor Red
    exit 1
}

Write-Host "`n=== 2. Creating 3 Merchant Accounts ===" -ForegroundColor Cyan
$mTech      = Register-Or-Login -Name "Aarav Tech Store"      -Email "merchant.tech@eshop.com"      -Role "MERCHANT" -Phone "+91 98100 11001" -Address "12 Cyber Hub, Gurugram"      -ClientIp "10.1.0.1"
$mLifestyle = Register-Or-Login -Name "Meera Lifestyle Co"    -Email "merchant.lifestyle@eshop.com" -Role "MERCHANT" -Phone "+91 98100 11002" -Address "44 Linking Road, Mumbai"     -ClientIp "10.1.0.2"
$mEveryday  = Register-Or-Login -Name "Vikram Everyday Mart"  -Email "merchant.everyday@eshop.com"  -Role "MERCHANT" -Phone "+91 98100 11003" -Address "88 Indiranagar, Bengaluru"   -ClientIp "10.1.0.3"

Write-Host "`n=== 3. Creating 9 Customer Accounts ===" -ForegroundColor Cyan
# 2 New Customers (no phone/address yet -> eligible for +50 profile bonus & +100 first order bonus)
$cNew1 = Register-Or-Login -Name "Riya Sharma"   -Email "riya.new@eshop.com"   -Role "CUSTOMER" -Phone $null -Address $null -ClientIp "10.2.0.1"
$cNew2 = Register-Or-Login -Name "Kabir Verma"   -Email "kabir.new@eshop.com"  -Role "CUSTOMER" -Phone $null -Address $null -ClientIp "10.2.0.2"

# 5 Regular Customers
$cReg1 = Register-Or-Login -Name "Ananya Patel"  -Email "ananya@eshop.com"     -Role "CUSTOMER" -Phone "+91 98200 22001" -Address "21 Satellite Rd, Ahmedabad"  -ClientIp "10.2.0.3"
$cReg2 = Register-Or-Login -Name "Rohan Nair"    -Email "rohan@eshop.com"      -Role "CUSTOMER" -Phone "+91 98200 22002" -Address "15 MG Road, Kochi"           -ClientIp "10.2.0.4"
$cReg3 = Register-Or-Login -Name "Sneha Kapoor"  -Email "sneha@eshop.com"      -Role "CUSTOMER" -Phone "+91 98200 22003" -Address "9 Park Street, Kolkata"      -ClientIp "10.2.0.5"
$cReg4 = Register-Or-Login -Name "Aditya Joshi"  -Email "aditya@eshop.com"     -Role "CUSTOMER" -Phone "+91 98200 22004" -Address "7 FC Road, Pune"             -ClientIp "10.2.0.6"
$cReg5 = Register-Or-Login -Name "Neha Gupta"    -Email "neha@eshop.com"       -Role "CUSTOMER" -Phone "+91 98200 22005" -Address "33 Banjara Hills, Hyderabad" -ClientIp "10.2.0.7"

# 2 Power Buyers (Silver & Gold tiers)
$cSilver = Register-Or-Login -Name "Karan Malhotra" -Email "karan.silver@eshop.com" -Role "CUSTOMER" -Phone "+91 98300 33001" -Address "5 Golf Links, New Delhi" -ClientIp "10.2.0.8"
$cGold   = Register-Or-Login -Name "Priya Menon"    -Email "priya.gold@eshop.com"   -Role "CUSTOMER" -Phone "+91 98300 33002" -Address "18 Boat Club Rd, Chennai" -ClientIp "10.2.0.9"

Write-Host "`n=== 4. Creating 24 Products Across 8 Categories ===" -ForegroundColor Cyan
$existingProducts = Invoke-EshopApi -Method "GET" -Path "/api/products" -ClientIp "10.3.0.1"
$existingNames = @{}
foreach ($p in $existingProducts) { $existingNames[$p.name] = $true }

$catalog = @(
    # Electronics (Merchant 1: mTech)
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Sony WH-1000XM5 Wireless Headphones"; category = "electronics"; price = 29990; stock = 25; desc = "Industry-leading noise cancellation with 30-hour battery life."; img = "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Apple MacBook Air M3 16GB"; category = "electronics"; price = 114900; stock = 10; desc = "13.6-inch Liquid Retina display, M3 chip, 512GB SSD."; img = "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Keychron K2 Wireless Keyboard"; category = "electronics"; price = 8499; stock = 3; desc = "Compact 75% mechanical keyboard with hot-swappable tactile switches."; img = "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=700&q=80" },

    # Toys & Games (Merchant 1: mTech)
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "DualSense Wireless Controller"; category = "toys"; price = 5990; stock = 20; desc = "Haptic feedback and adaptive triggers for immersive gaming."; img = "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Classic Wooden Chess Set"; category = "toys"; price = 1799; stock = 18; desc = "Handcrafted folding walnut chess board with weighted pieces."; img = "https://images.unsplash.com/photo-1529699211952-734e80c4d42b?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Retro Handheld Game Console"; category = "toys"; price = 4499; stock = 0; desc = "3.5-inch IPS screen portable retro emulator console."; img = "" },

    # Fashion (Merchant 2: mLifestyle)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Heavyweight Oversized Cotton Hoodie"; category = "fashion"; price = 2499; stock = 40; desc = "450 GSM French terry cotton hoodie in washed charcoal."; img = "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Vintage Washed Denim Jacket"; category = "fashion"; price = 3799; stock = 22; desc = "100% rigid cotton denim jacket with brass hardware."; img = "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Pure Linen Relaxed Shirt"; category = "fashion"; price = 1899; stock = 35; desc = "Breathable European flax linen button-down shirt."; img = "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=700&q=80" },

    # Home & Kitchen (Merchant 2: mLifestyle)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Minimalist Matte Desk Lamp"; category = "home"; price = 2999; stock = 28; desc = "Adjustable aluminum task lamp with warm/cool LED modes."; img = "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Gooseneck Pour-Over Electric Kettle"; category = "home"; price = 6499; stock = 15; desc = "Variable temperature stainless steel kettle for coffee & tea."; img = "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Ceramic Matte Dinnerware Set (12-Pc)"; category = "home"; price = 4299; stock = 4; desc = "Stoneware plates and bowls, dishwasher and microwave safe."; img = "https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=700&q=80" },

    # Beauty & Personal Care (Merchant 2: mLifestyle)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Vitamin C Hydrating Face Serum"; category = "beauty"; price = 899; stock = 55; desc = "15% Vitamin C + Hyaluronic Acid brightening daily serum."; img = "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Cedarwood & Bergamot Eau de Parfum"; category = "beauty"; price = 3299; stock = 18; desc = "Long-lasting woody citrus fragrance, 100ml."; img = "https://images.unsplash.com/photo-1594035910387-fea47794261f?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Precision Beard & Hair Trimmer"; category = "beauty"; price = 2199; stock = 30; desc = "USB-C fast charge titanium blade grooming kit."; img = "" },

    # Sports & Fitness (Merchant 3: mEveryday)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Hex Rubber Dumbbell Pair (10kg x 2)"; category = "sports"; price = 3499; stock = 20; desc = "Anti-roll cast iron core dumbbells with knurled chrome grip."; img = "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Non-Slip TPE Yoga Mat (6mm)"; category = "sports"; price = 1299; stock = 45; desc = "Eco-friendly dual-layer cushioned mat with carrying strap."; img = "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Insulated Stainless Steel Flask (1L)"; category = "sports"; price = 999; stock = 60; desc = "Double-wall vacuum insulated bottle keeps drinks cold 24h."; img = "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=700&q=80" },

    # Books & Stationery (Merchant 3: mEveryday)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Designing Data-Intensive Applications"; category = "books"; price = 1499; stock = 35; desc = "Martin Kleppmann's definitive guide to scalable systems."; img = "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Hardcover Dotted Bullet Journal (A5)"; category = "books"; price = 599; stock = 80; desc = "120 GSM fountain-pen friendly ivory paper, 192 pages."; img = "https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Matte Black Metal Fountain Pen"; category = "books"; price = 1199; stock = 25; desc = "Fine stainless steel nib with refillable ink converter."; img = "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=700&q=80" },

    # Automotive & Tools (Merchant 3: mEveryday)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Portable Digital Tire Inflator"; category = "automotive"; price = 2799; stock = 22; desc = "150 PSI cordless air compressor with auto shut-off LED gauge."; img = "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "46-Piece Chrome Vanadium Socket Kit"; category = "automotive"; price = 1899; stock = 30; desc = "1/4-inch drive ratchet, extension bars, and metric bits."; img = "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Magnetic 360 Car Phone Mount"; category = "automotive"; price = 799; stock = 50; desc = "Strong neodymium vent & dashboard mount for all phones."; img = "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=700&q=80" },

    # --- Batch 2: 24 More Products (3 more per category) ---
    # Electronics (mTech)
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Samsung Galaxy S24 Ultra 5G"; category = "electronics"; price = 129999; stock = 12; desc = "200MP camera, titanium frame, built-in S-Pen, 256GB storage."; img = "https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Anker 100W GaN USB-C Charger"; category = "electronics"; price = 4499; stock = 38; desc = "3-port fast charging brick for laptops, tablets, and phones."; img = "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "LG UltraGear 27-Inch 165Hz Monitor"; category = "electronics"; price = 21990; stock = 14; desc = "QHD IPS 1ms response time display with HDR10 support."; img = "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=700&q=80" },

    # Fashion (mLifestyle)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Merino Wool Crewneck Sweater"; category = "fashion"; price = 4199; stock = 19; desc = "Extra-fine breathable merino wool knit pullover."; img = "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Classic Leather Minimalist Sneakers"; category = "fashion"; price = 4999; stock = 25; desc = "Full-grain white leather low-top court sneakers."; img = "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Polarized Aviator Sunglasses"; category = "fashion"; price = 2599; stock = 32; desc = "Ultralight titanium frame with UV400 polarized lenses."; img = "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700&q=80" },

    # Home & Kitchen (mLifestyle)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Cast Iron Dutch Oven (4.5L)"; category = "home"; price = 5499; stock = 11; desc = "Enameled heavy-duty pot for slow cooking, baking, and roasting."; img = "https://images.unsplash.com/photo-1584990347449-a2d4c2c044c9?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Bamboo Monitor Stand & Organizer"; category = "home"; price = 1899; stock = 27; desc = "Ergonomic desk riser with built-in phone and pen slots."; img = "https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Egyptian Cotton Bath Towel Set (4-Pc)"; category = "home"; price = 2199; stock = 40; desc = "600 GSM ultra-plush quick-dry bath and hand towels."; img = "https://images.unsplash.com/photo-1616627561839-074385245ff6?w=700&q=80" },

    # Beauty & Personal Care (mLifestyle)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Niacinamide 10% Pore Refining Serum"; category = "beauty"; price = 699; stock = 65; desc = "Balances oil and smooths skin texture for daily use."; img = "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Argan Oil Deep Repair Hair Mask"; category = "beauty"; price = 1149; stock = 28; desc = "Nourishing keratin & Moroccan argan treatment, 250g."; img = "https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Sonic Electric Toothbrush"; category = "beauty"; price = 2899; stock = 20; desc = "5 brushing modes, 2-minute smart timer, 30-day battery."; img = "https://images.unsplash.com/photo-1559591937-abc5695b3c4b?w=700&q=80" },

    # Sports & Fitness (mEveryday)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Fabric Resistance Bands Set (3-Level)"; category = "sports"; price = 799; stock = 55; desc = "Non-slip light, medium, and heavy glute & strength bands."; img = "https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Speed Bearing Jump Rope"; category = "sports"; price = 549; stock = 70; desc = "Adjustable steel cable skipping rope with aluminum handles."; img = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "40L Water-Resistant Gym Duffel Bag"; category = "sports"; price = 2199; stock = 24; desc = "Separate ventilated shoe compartment and padded shoulder strap."; img = "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700&q=80" },

    # Books & Stationery (mEveryday)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Atomic Habits by James Clear"; category = "books"; price = 549; stock = 90; desc = "An easy and proven way to build good habits and break bad ones."; img = "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Clean Code by Robert C. Martin"; category = "books"; price = 1199; stock = 40; desc = "A handbook of agile software craftsmanship."; img = "https://images.unsplash.com/photo-1532012197267-da84d127e765?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Desk Acrylic Pen & Sticky Note Organizer"; category = "books"; price = 699; stock = 45; desc = "Minimalist 5-compartment stationery caddy for clean desks."; img = "https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?w=700&q=80" },

    # Toys & Games (mTech)
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Catan Strategy Board Game"; category = "toys"; price = 2499; stock = 16; desc = "Award-winning resource trading and settlement building game."; img = "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "3x3 Magnetic Speed Cube"; category = "toys"; price = 649; stock = 60; desc = "Stickerless smooth corner-cutting speed puzzle cube."; img = "https://images.unsplash.com/photo-1577401239170-897942555fb3?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "1000-Piece Architectural City Puzzle"; category = "toys"; price = 899; stock = 30; desc = "Precision-cut matte finish jigsaw puzzle for adults & teens."; img = "https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=700&q=80" },

    # Automotive & Tools (mEveryday)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "2K Dual Dash Cam with Night Vision"; category = "automotive"; price = 5999; stock = 14; desc = "170-degree wide-angle car DVR with loop recording & G-sensor."; img = "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "12V Cordless Brushless Drill Driver"; category = "automotive"; price = 4299; stock = 17; desc = "2-speed variable torque drill with 2 lithium batteries & case."; img = "https://images.unsplash.com/photo-1504148455328-c376907d081c?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Microfiber Car Detailing Kit (8-Pc)"; category = "automotive"; price = 899; stock = 45; desc = "Plush wash mitt, drying towels, and rim detailing brushes."; img = "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?w=700&q=80" },

    # --- Batch 3: 48 More Products (Color, Brand & Merchant Variations) ---
    # Electronics (mTech + mEveryday)
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Bose QuietComfort Ultra Headphones - Black"; category = "electronics"; price = 32900; stock = 14; desc = "Spatial audio noise cancelling over-ear headphones in Matte Black."; img = "https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Sony WH-1000XM5 Headphones - Silver"; category = "electronics"; price = 29990; stock = 18; desc = "Platinum Silver edition with 30-hour battery and multipoint Bluetooth."; img = "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Keychron K2 Wireless Keyboard - White"; category = "electronics"; price = 8699; stock = 12; desc = "Retro White edition 75% mechanical keyboard with brown switches."; img = "https://images.unsplash.com/photo-1595225476474-87563907a212?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Logitech MX Master 3S Mouse - Graphite"; category = "electronics"; price = 9495; stock = 22; desc = "8000 DPI quiet-click ergonomic wireless productivity mouse."; img = "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Belkin 65W Dual USB-C Wall Charger"; category = "electronics"; price = 3499; stock = 30; desc = "Compact PPS fast charger for laptops and smartphones."; img = "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "JBL Flip 6 Portable Speaker - Navy"; category = "electronics"; price = 9999; stock = 25; desc = "IP67 waterproof Bluetooth speaker in Squad Navy."; img = "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=700&q=80" },

    # Fashion (mLifestyle + mEveryday)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Organic Cotton Crewneck T-Shirt - Black"; category = "fashion"; price = 799; stock = 60; desc = "220 GSM combed cotton everyday tee in Jet Black."; img = "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Organic Cotton Crewneck T-Shirt - White"; category = "fashion"; price = 799; stock = 65; desc = "220 GSM combed cotton everyday tee in Crisp White."; img = "https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Organic Cotton Crewneck T-Shirt - Olive"; category = "fashion"; price = 849; stock = 45; desc = "220 GSM combed cotton everyday tee in Olive Green."; img = "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Urban Graphic Oversized T-Shirt - Navy"; category = "fashion"; price = 1199; stock = 35; desc = "Drop-shoulder streetwear tee in Deep Navy."; img = "https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Heavyweight Oversized Cotton Hoodie - Sage"; category = "fashion"; price = 2599; stock = 28; desc = "450 GSM French terry hoodie in Sage Green."; img = "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Classic Leather Minimalist Sneakers - Black"; category = "fashion"; price = 5199; stock = 20; desc = "Full-grain matte black low-top court sneakers."; img = "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700&q=80" },

    # Home & Kitchen (mLifestyle + mEveryday)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Minimalist Matte Desk Lamp - White"; category = "home"; price = 2999; stock = 20; desc = "Matte White aluminum task lamp with warm/cool LED modes."; img = "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Double-Wall Espresso Glass Set (4-Pc)"; category = "home"; price = 1299; stock = 40; desc = "Borosilicate insulated coffee glasses, 150ml each."; img = "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "French Press Coffee Maker (1L) - Matte Black"; category = "home"; price = 1999; stock = 26; desc = "Double-filtered stainless steel plunger coffee brewer."; img = "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Linen Throw Cushion Covers (Set of 2) - Beige"; category = "home"; price = 999; stock = 50; desc = "Textured Belgian flax sofa cushion covers, 18x18 inch."; img = "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Airtight Glass Spice Jar Set (12-Pc)"; category = "home"; price = 1599; stock = 32; desc = "Bamboo lid glass spice containers with minimalist labels."; img = "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Cast Iron Skillet Pan (10-Inch)"; category = "home"; price = 2499; stock = 18; desc = "Pre-seasoned heavy cast iron frying pan for induction & gas."; img = "https://images.unsplash.com/photo-1584990347449-a2d4c2c044c9?w=700&q=80" },

    # Beauty & Personal Care (mLifestyle + mEveryday)
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Hyaluronic Acid Deep Hydration Gel"; category = "beauty"; price = 749; stock = 45; desc = "Oil-free lightweight daily moisturizer for all skin types."; img = "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Salicylic Acid 2% Clarifying Cleanser"; category = "beauty"; price = 549; stock = 60; desc = "Gentle foaming face wash for clear pores."; img = "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "SPF 50+ Matte Sunscreen Fluid"; category = "beauty"; price = 649; stock = 50; desc = "Zero white-cast broad spectrum UVA/UVB daily sunscreen."; img = "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Sandalwood & Vetiver Eau de Parfum"; category = "beauty"; price = 3499; stock = 16; desc = "Warm earthy evening fragrance, 100ml."; img = "https://images.unsplash.com/photo-1594035910387-fea47794261f?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Rosemary Scalp Strengthening Hair Oil"; category = "beauty"; price = 699; stock = 38; desc = "Cold-pressed rosemary, jojoba, and castor oil blend."; img = "https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Sonic Electric Toothbrush - White"; category = "beauty"; price = 2899; stock = 22; desc = "Pearl White edition with 2 replacement brush heads."; img = "https://images.unsplash.com/photo-1559591937-abc5695b3c4b?w=700&q=80" },

    # Sports & Fitness (mEveryday + mLifestyle)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Hex Rubber Dumbbell Pair (5kg x 2)"; category = "sports"; price = 1999; stock = 30; desc = "Compact 5kg pair for home strength and toning workouts."; img = "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Non-Slip TPE Yoga Mat (6mm) - Slate"; category = "sports"; price = 1299; stock = 40; desc = "Slate Grey dual-layer cushioned yoga and pilates mat."; img = "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Insulated Stainless Steel Flask (1L) - Olive"; category = "sports"; price = 999; stock = 50; desc = "Matte Olive vacuum insulated bottle, leakproof cap."; img = "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Dry-Fit Running T-Shirt - Charcoal"; category = "sports"; price = 999; stock = 45; desc = "Moisture-wicking breathable athletic running tee."; img = "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "High-Density Foam Roller (45cm)"; category = "sports"; price = 1099; stock = 28; desc = "Deep tissue muscle recovery roller for back and legs."; img = "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "40L Water-Resistant Gym Duffel - Black"; category = "sports"; price = 2299; stock = 22; desc = "Stealth Black edition with ventilated shoe pocket."; img = "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700&q=80" },

    # Books & Stationery (mEveryday + mLifestyle)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "System Design Interview Vol. 1"; category = "books"; price = 1599; stock = 30; desc = "Alex Xu's insider guide to scalable system architecture."; img = "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "The Pragmatic Programmer"; category = "books"; price = 1699; stock = 25; desc = "20th Anniversary Edition hardcover for modern developers."; img = "https://images.unsplash.com/photo-1532012197267-da84d127e765?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Hardcover Dotted Bullet Journal - Navy"; category = "books"; price = 599; stock = 75; desc = "Midnight Navy 120 GSM dot-grid notebook, 192 pages."; img = "https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Deep Work by Cal Newport"; category = "books"; price = 499; stock = 65; desc = "Rules for focused success in a distracted world."; img = "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Brushed Silver Metal Fountain Pen"; category = "books"; price = 1249; stock = 20; desc = "Medium stainless steel nib with gift box."; img = "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=700&q=80" },
    @{ token = $mLifestyle.token; ip = "10.1.0.2"; name = "Minimalist Weekly Desk Planner Pad"; category = "books"; price = 399; stock = 90; desc = "52 tear-off weekly productivity sheets, A4 size."; img = "https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?w=700&q=80" },

    # Toys & Games (mTech + mEveryday)
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "DualSense Wireless Controller - Midnight Black"; category = "toys"; price = 5990; stock = 18; desc = "Midnight Black edition PS5 DualSense controller."; img = "https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Xbox Wireless Controller - Carbon Black"; category = "toys"; price = 5490; stock = 22; desc = "Textured grip, hybrid D-pad, USB-C and Bluetooth."; img = "https://images.unsplash.com/photo-1600080972464-8e5f35f63d08?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Ticket to Ride Europe Board Game"; category = "toys"; price = 2799; stock = 15; desc = "Classic cross-country train adventure strategy board game."; img = "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "4x4 Magnetic Speed Cube"; category = "toys"; price = 899; stock = 40; desc = "Smooth stickerless 4x4 competition puzzle cube."; img = "https://images.unsplash.com/photo-1577401239170-897942555fb3?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "1000-Piece Night Skyline Puzzle"; category = "toys"; price = 949; stock = 25; desc = "Matte anti-glare jigsaw puzzle for family game nights."; img = "https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "Travel Magnetic Chess & Checkers Set"; category = "toys"; price = 999; stock = 30; desc = "Compact folding magnetic board for travel."; img = "https://images.unsplash.com/photo-1529699211952-734e80c4d42b?w=700&q=80" },

    # Automotive & Tools (mEveryday + mTech)
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Heavy-Duty Car Jump Starter Power Bank"; category = "automotive"; price = 4999; stock = 15; desc = "12000mAh 1000A peak jump starter with LED flashlight."; img = "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "4K Front & Rear Dash Cam Pro"; category = "automotive"; price = 7499; stock = 10; desc = "Wi-Fi GPS car camera with parking monitor."; img = "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Precision Screwdriver Bit Set (64-Pc)"; category = "automotive"; price = 1499; stock = 35; desc = "Magnetic S2 steel bits for electronics, laptops, and repairs."; img = "https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=700&q=80" },
    @{ token = $mTech.token; ip = "10.1.0.1"; name = "15W MagSafe Car Vent Wireless Charger"; category = "automotive"; price = 1999; stock = 28; desc = "Fast magnetic wireless car mount for iPhone & Qi2 phones."; img = "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "20V Cordless Impact Wrench Kit"; category = "automotive"; price = 6499; stock = 12; desc = "High-torque brushless wrench for lug nuts and bolts."; img = "https://images.unsplash.com/photo-1504148455328-c376907d081c?w=700&q=80" },
    @{ token = $mEveryday.token; ip = "10.1.0.3"; name = "Ceramic Spray Car Wax & Sealant (500ml)"; category = "automotive"; price = 949; stock = 40; desc = "Hydrophobic SiO2 paint protection shine spray."; img = "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?w=700&q=80" }
)

$createdProducts = @()
foreach ($item in $catalog) {
    if ($existingNames.ContainsKey($item.name)) {
        $match = $existingProducts | Where-Object { $_.name -eq $item.name } | Select-Object -First 1
        $createdProducts += $match
        continue
    }
    $body = @{
        name          = $item.name
        category      = $item.category
        price         = $item.price
        stockQuantity = $item.stock
        description   = $item.desc
        imageUrl      = $item.img
    }
    $p = Invoke-EshopApi -Method "POST" -Path "/api/products" -Body $body -Token $item.token -ClientIp $item.ip
    $createdProducts += $p
    Write-Host "[+] Added product: $($p.name) (id=$($p.id), cat=$($p.category))" -ForegroundColor Green
}

function Place-SampleOrder {
    param(
        [object]$Customer,
        [long]$ProductId,
        [int]$Qty,
        [string]$PaymentMethod,
        [string]$Outcome, # CONFIRMED, PENDING, CANCELLED
        [string]$ClientIp,
        [bool]$UseLoyalty = $false
    )
    if (-not $ProductId) { return }
    try {
        $null = Invoke-EshopApi -Method "POST" -Path "/api/cart" -Body @{ productId = $ProductId; quantity = $Qty } -Token $Customer.token -ClientIp $ClientIp
        $order = Invoke-EshopApi -Method "POST" -Path "/api/orders" -Body @{ paymentMethod = $PaymentMethod; useLoyaltyPoints = $UseLoyalty } -Token $Customer.token -ClientIp $ClientIp
        $oid = $order.orderId
        if ($Outcome -eq "CONFIRMED" -and $PaymentMethod -ne "COD") {
            $null = Invoke-EshopApi -Method "PUT" -Path "/api/orders/$oid/confirm" -Token $Customer.token -ClientIp $ClientIp
        } elseif ($Outcome -eq "CANCELLED") {
            $null = Invoke-EshopApi -Method "PUT" -Path "/api/orders/$oid/cancel" -Token $Customer.token -ClientIp $ClientIp
        }
        Write-Host "[+] Order #$oid for $($Customer.email) -> $PaymentMethod / $Outcome" -ForegroundColor Green
    } catch {
        Write-Host "[!] Skipped order for $($Customer.email): $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
}

Write-Host "`n=== 5. Creating Sample Orders & Loyalty History ===" -ForegroundColor Cyan
$existingOrders = Invoke-EshopApi -Method "GET" -Path "/api/orders" -Token $cReg1.token -ClientIp "10.2.0.3"
if ($existingOrders.Count -gt 0) {
    Write-Host "[=] Sample orders already exist ($($existingOrders.Count) for ananya@eshop.com) - skipping order seeding." -ForegroundColor Yellow
} else {
$pHeadphones = ($createdProducts | Where-Object { $_.name -like "Sony WH-1000XM5*" } | Select-Object -First 1).id
$pMacBook    = ($createdProducts | Where-Object { $_.name -like "Apple MacBook Air*" } | Select-Object -First 1).id
$pHoodie     = ($createdProducts | Where-Object { $_.name -like "Heavyweight Oversized*" } | Select-Object -First 1).id
$pLamp       = ($createdProducts | Where-Object { $_.name -like "Minimalist Matte Desk Lamp*" } | Select-Object -First 1).id
$pSerum      = ($createdProducts | Where-Object { $_.name -like "Vitamin C*" } | Select-Object -First 1).id
$pBook       = ($createdProducts | Where-Object { $_.name -like "Designing Data-Intensive*" } | Select-Object -First 1).id
$pYoga       = ($createdProducts | Where-Object { $_.name -like "Non-Slip TPE*" } | Select-Object -First 1).id
$pInflator   = ($createdProducts | Where-Object { $_.name -like "Portable Digital Tire*" } | Select-Object -First 1).id

# Regular Customers (mixed CONFIRMED, PENDING, CANCELLED)
Place-SampleOrder -Customer $cReg1 -ProductId $pHoodie   -Qty 1 -PaymentMethod "COD"      -Outcome "CONFIRMED" -ClientIp "10.2.0.3"
Place-SampleOrder -Customer $cReg1 -ProductId $pLamp     -Qty 1 -PaymentMethod "RAZORPAY" -Outcome "PENDING"   -ClientIp "10.2.0.3"
Place-SampleOrder -Customer $cReg2 -ProductId $pBook     -Qty 2 -PaymentMethod "RAZORPAY" -Outcome "CONFIRMED" -ClientIp "10.2.0.4"
Place-SampleOrder -Customer $cReg2 -ProductId $pYoga     -Qty 1 -PaymentMethod "RAZORPAY" -Outcome "CANCELLED" -ClientIp "10.2.0.4"
Place-SampleOrder -Customer $cReg3 -ProductId $pSerum    -Qty 2 -PaymentMethod "COD"      -Outcome "CONFIRMED" -ClientIp "10.2.0.5"
Place-SampleOrder -Customer $cReg4 -ProductId $pInflator -Qty 1 -PaymentMethod "RAZORPAY" -Outcome "CONFIRMED" -ClientIp "10.2.0.6"
Place-SampleOrder -Customer $cReg5 -ProductId $pHeadphones -Qty 1 -PaymentMethod "RAZORPAY" -Outcome "PENDING" -ClientIp "10.2.0.7"

# Power Buyers (reach Silver 500+ & Gold 2000+ lifetime loyalty points)
Place-SampleOrder -Customer $cSilver -ProductId $pHeadphones -Qty 2 -PaymentMethod "COD" -Outcome "CONFIRMED" -ClientIp "10.2.0.8"
Place-SampleOrder -Customer $cGold   -ProductId $pMacBook    -Qty 2 -PaymentMethod "COD" -Outcome "CONFIRMED" -ClientIp "10.2.0.9"
Place-SampleOrder -Customer $cGold   -ProductId $pHoodie     -Qty 1 -PaymentMethod "COD" -Outcome "CONFIRMED" -ClientIp "10.2.0.9" -UseLoyalty $true
}

Write-Host "`n=== 6. Creating Multi-Item Baskets for Association Rules ===" -ForegroundColor Cyan
function Place-BasketOrder {
    param([object]$Customer, [long[]]$ProductIds, [string]$ClientIp)
    $validIds = $ProductIds | Where-Object { $_ -gt 0 }
    if ($validIds.Count -lt 2) { return }
    try {
        foreach ($prodId in $validIds) {
            $null = Invoke-EshopApi -Method "POST" -Path "/api/cart" -Body @{ productId = $prodId; quantity = 1 } -Token $Customer.token -ClientIp $ClientIp
        }
        $order = Invoke-EshopApi -Method "POST" -Path "/api/orders" -Body @{ paymentMethod = "COD"; useLoyaltyPoints = $false } -Token $Customer.token -ClientIp $ClientIp
        Write-Host "[+] Multi-item Order #$($order.orderId) ($($validIds.Count) items) for $($Customer.email)" -ForegroundColor Green
    } catch {
        Write-Host "[!] Skipped basket for $($Customer.email): $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
}

$snehaOrders = Invoke-EshopApi -Method "GET" -Path "/api/orders" -Token $cReg3.token -ClientIp "10.2.0.5"
if ($snehaOrders.Count -ge 2) {
    Write-Host "[=] Multi-item baskets already seeded - skipping." -ForegroundColor Yellow
} else {
    $idHeadphones = ($createdProducts | Where-Object { $_.name -eq "Sony WH-1000XM5 Wireless Headphones" } | Select-Object -First 1).id
    $idCharger    = ($createdProducts | Where-Object { $_.name -eq "Anker 100W GaN USB-C Charger" } | Select-Object -First 1).id
    $idKeyboard   = ($createdProducts | Where-Object { $_.name -eq "Keychron K2 Wireless Keyboard" } | Select-Object -First 1).id
    $idMouse      = ($createdProducts | Where-Object { $_.name -eq "Logitech MX Master 3S Mouse - Graphite" } | Select-Object -First 1).id

    $idHoodie     = ($createdProducts | Where-Object { $_.name -eq "Heavyweight Oversized Cotton Hoodie" } | Select-Object -First 1).id
    $idTeeBlack   = ($createdProducts | Where-Object { $_.name -eq "Organic Cotton Crewneck T-Shirt - Black" } | Select-Object -First 1).id
    $idSneakers   = ($createdProducts | Where-Object { $_.name -eq "Classic Leather Minimalist Sneakers" } | Select-Object -First 1).id

    $idYoga       = ($createdProducts | Where-Object { $_.name -eq "Non-Slip TPE Yoga Mat (6mm)" } | Select-Object -First 1).id
    $idDumbbell   = ($createdProducts | Where-Object { $_.name -eq "Hex Rubber Dumbbell Pair (5kg x 2)" } | Select-Object -First 1).id
    $idFlask      = ($createdProducts | Where-Object { $_.name -eq "Insulated Stainless Steel Flask (1L)" } | Select-Object -First 1).id

    $idBook1      = ($createdProducts | Where-Object { $_.name -eq "Designing Data-Intensive Applications" } | Select-Object -First 1).id
    $idJournal    = ($createdProducts | Where-Object { $_.name -eq "Hardcover Dotted Bullet Journal (A5)" } | Select-Object -First 1).id
    $idPen        = ($createdProducts | Where-Object { $_.name -eq "Matte Black Metal Fountain Pen" } | Select-Object -First 1).id

    # Tech companion baskets (2+ orders each -> rational associations!)
    Place-BasketOrder -Customer $cReg3   -ProductIds @($idHeadphones, $idCharger, $idKeyboard) -ClientIp "10.2.0.5"
    Place-BasketOrder -Customer $cReg4   -ProductIds @($idHeadphones, $idCharger, $idMouse)    -ClientIp "10.2.0.6"
    Place-BasketOrder -Customer $cSilver -ProductIds @($idHeadphones, $idKeyboard, $idMouse)   -ClientIp "10.2.0.8"

    # Fashion companion baskets
    Place-BasketOrder -Customer $cReg1   -ProductIds @($idHoodie, $idTeeBlack, $idSneakers)    -ClientIp "10.2.0.3"
    Place-BasketOrder -Customer $cReg5   -ProductIds @($idHoodie, $idTeeBlack, $idSneakers)    -ClientIp "10.2.0.7"

    # Sports companion baskets
    Place-BasketOrder -Customer $cReg2   -ProductIds @($idYoga, $idDumbbell, $idFlask)         -ClientIp "10.2.0.4"
    Place-BasketOrder -Customer $cReg3   -ProductIds @($idYoga, $idDumbbell, $idFlask)         -ClientIp "10.2.0.5"

    # Books & Stationery companion baskets
    Place-BasketOrder -Customer $cReg4   -ProductIds @($idBook1, $idJournal, $idPen)           -ClientIp "10.2.0.6"
    Place-BasketOrder -Customer $cReg5   -ProductIds @($idBook1, $idJournal, $idPen)           -ClientIp "10.2.0.7"
}

Write-Host "`n=== Seeding Complete! ===" -ForegroundColor Cyan
Write-Host "All accounts use password: $DefaultPassword" -ForegroundColor White
