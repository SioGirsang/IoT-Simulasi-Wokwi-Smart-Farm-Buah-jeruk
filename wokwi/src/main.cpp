#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// ─── Pin Definitions ───────────────────────────────────────────────────────
#define DHT_PIN        15
#define DHT_TYPE       DHT22
#define SOIL_PIN       34
#define RELAY_PIN      5
#define LED_PIN        2

// ─── WiFi & Server ─────────────────────────────────────────────────────────
const char* WIFI_SSID     = "Wokwi-GUEST";
const char* WIFI_PASS     = "";
// Wokwi VS Code extension → gateway ke localhost
const char* SERVER_URL    = "http://host.wokwi.internal:3000";

// ─── Thresholds ────────────────────────────────────────────────────────────
const int   SOIL_DRY      = 30;   // % — pompa ON jika di bawah ini
const int   SOIL_WET      = 70;   // % — pompa OFF jika di atas ini
const unsigned long SEND_INTERVAL = 1000; // ms (1 detik)

// ─── Objects ───────────────────────────────────────────────────────────────
DHT dht(DHT_PIN, DHT_TYPE);
LiquidCrystal_I2C lcd(0x27, 16, 2);

// ─── State ─────────────────────────────────────────────────────────────────
bool  pumpState    = false;
String pumpMode    = "AUTO";   // AUTO | MANUAL_ON | MANUAL_OFF
unsigned long lastSend = 0;

// ─── Custom LCD Characters ─────────────────────────────────────────────────
byte dropChar[8] = {
  0b00100, 0b00100, 0b01110, 0b01110,
  0b11111, 0b11111, 0b11111, 0b01110
};
byte leafChar[8] = {
  0b00000, 0b00110, 0b01110, 0b11110,
  0b11110, 0b01110, 0b00110, 0b00000
};

// ───────────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);

  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN,   OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(LED_PIN,   LOW);

  // LCD init
  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();
  lcd.createChar(0, dropChar);
  lcd.createChar(1, leafChar);

  lcd.setCursor(0, 0);
  lcd.print("  Jeruk IoT v1  ");
  lcd.setCursor(0, 1);
  lcd.print(" Menghubungkan..");
  delay(1000);

  // DHT init
  dht.begin();

  // WiFi
  Serial.print("[WiFi] Connecting to ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  int attempt = 0;
  while (WiFi.status() != WL_CONNECTED && attempt < 20) {
    delay(500);
    Serial.print(".");
    attempt++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n[WiFi] Connected! IP: " + WiFi.localIP().toString());
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi Connected!");
    lcd.setCursor(0, 1);
    lcd.print(WiFi.localIP().toString());
    delay(2000);
  } else {
    Serial.println("\n[WiFi] Failed — offline mode");
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi GAGAL!");
    lcd.setCursor(0, 1);
    lcd.print("Mode Offline");
    delay(2000);
  }
}

// ───────────────────────────────────────────────────────────────────────────
int readSoilMoisture() {
  int raw = analogRead(SOIL_PIN);
  // ADC 0-4095 → 0% (kering) - 100% (basah)
  int pct = map(raw, 4095, 0, 0, 100);
  return constrain(pct, 0, 100);
}

// ───────────────────────────────────────────────────────────────────────────
void controlPump(bool state) {
  pumpState = state;
  digitalWrite(RELAY_PIN, state ? HIGH : LOW);
  digitalWrite(LED_PIN,   state ? HIGH : LOW);
}

// ───────────────────────────────────────────────────────────────────────────
void fetchPumpControl() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  String url = String(SERVER_URL) + "/api/control/pump";
  http.begin(url);
  http.setTimeout(3000);

  int code = http.GET();
  if (code == 200) {
    String payload = http.getString();
    StaticJsonDocument<128> doc;
    if (!deserializeJson(doc, payload)) {
      String mode = doc["mode"] | "AUTO";
      pumpMode = mode;

      if (mode == "MANUAL_ON") {
        controlPump(true);
      } else if (mode == "MANUAL_OFF") {
        controlPump(false);
      }
      // AUTO → handled by sensor logic
    }
  }
  http.end();
}

// ───────────────────────────────────────────────────────────────────────────
void sendSensorData(float temp, float hum, int soil) {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  String url = String(SERVER_URL) + "/api/sensor";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(5000);

  StaticJsonDocument<256> doc;
  doc["temperature"] = temp;
  doc["humidity"]    = hum;
  doc["soil"]        = soil;
  doc["pump"]        = pumpState;
  doc["mode"]        = pumpMode;

  String body;
  serializeJson(doc, body);

  int code = http.POST(body);
  if (code > 0) {
    Serial.printf("[HTTP] POST %d\n", code);
  } else {
    Serial.printf("[HTTP] Error: %s\n", http.errorToString(code).c_str());
  }
  http.end();
}

// ───────────────────────────────────────────────────────────────────────────
void updateLCD(float temp, float hum, int soil) {
  lcd.clear();

  // Baris 1: Suhu & Humidity
  lcd.setCursor(0, 0);
  lcd.write(byte(1)); // leaf icon
  lcd.printf("%.1fC ", temp);
  lcd.write(byte(0)); // drop icon
  lcd.printf("%.0f%%", hum);

  // Baris 2: Soil & Pump
  lcd.setCursor(0, 1);
  lcd.printf("Soil:%d%% ", soil);
  if (pumpState) {
    lcd.print("PUMP:ON ");
  } else {
    lcd.print("PUMP:OFF");
  }
}

// ───────────────────────────────────────────────────────────────────────────
void loop() {
  unsigned long now = millis();

  if (now - lastSend >= SEND_INTERVAL) {
    lastSend = now;

    // Baca sensor
    float temp = dht.readTemperature();
    float hum  = dht.readHumidity();
    int   soil = readSoilMoisture();

    // Validasi DHT
    if (isnan(temp) || isnan(hum)) {
      Serial.println("[DHT] Read failed");
      temp = 0.0;
      hum  = 0.0;
    }

    Serial.printf("[Sensor] Temp=%.1f°C Hum=%.1f%% Soil=%d%%\n", temp, hum, soil);

    // Fetch kontrol dari server (update pumpMode)
    fetchPumpControl();

    // Auto control logic
    if (pumpMode == "AUTO") {
      if (soil < SOIL_DRY && !pumpState) {
        Serial.println("[AUTO] Soil kering → Pompa ON");
        controlPump(true);
      } else if (soil >= SOIL_WET && pumpState) {
        Serial.println("[AUTO] Soil cukup → Pompa OFF");
        controlPump(false);
      }
    }

    // Update LCD
    updateLCD(temp, hum, soil);

    // Kirim ke server
    sendSensorData(temp, hum, soil);
  }
}