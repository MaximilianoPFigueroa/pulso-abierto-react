import "./style.css";

//Represennta el precio USD que devuelve la API para una criptomoneda

interface CryptoPrice {
  usd: number;
}
// Estructura de precios recibida, una moneda pueda no estar disponible.

interface CryptoPrices {
  bitcoin?: CryptoPrice;
  ethereum?: CryptoPrice;
  solana?: CryptoPrice;
}

//Estados posibles de la consulta para actualizar la interfaz de forma coherente.
type AppState= "initial" | "loading" | "success" | "empty" | "error";

// Datos de cada moneda que se muestran en las tarjetas de resultados.

interface CryptoInfo {
  id: keyof CryptoPrices;
  name: string;
  ticker: string;
  symbol: string;
}

//Endpoint de CoinGecko configurado para pedir los precios de las monedas en USD.
const API_URL= 
  "https://api.coingecko.com/api/v3/simple/price" + "?ids=bitcoin,ethereum,solana&vs_currencies=usd";

//Informacion que relaciona los identificadores de la API con sus nombres visibles.

const cryptocurrencies: CryptoInfo[] = [
  { id:"bitcoin", name: "Bitcoin", ticker: "BTC", symbol: "B"},
  { id:"ethereum", name: "Ethereum", ticker: "ETH", symbol: "E"},
  { id:"solana", name: "Solana", ticker: "SOL", symbol: "S"},
];
//Busca un elemento del HTML y detiene la aplicación con un error claro si no existe.

function getRequiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  
  if (!element) {
    throw new Error(`No se encontro el elemento requerido: ${selector}`);
  }
  return element;
}

//Referencias a los elementos de la pagina que utiliza esta aplicacion.
const form = getRequiredElement<HTMLFormElement>("#price-form");
const consultButton = 
  getRequiredElement<HTMLButtonElement>("#consult-button");
const retryButton = getRequiredElement<HTMLButtonElement>("#retry-button");
const statusMessage = 
  getRequiredElement<HTMLParagraphElement>("#status-message");
const resultsContainer = 
  getRequiredElement<HTMLDivElement>("#results-container");
const recoveryActions = 
  getRequiredElement<HTMLDivElement>("#recovery-actions");
const currentYear = getRequiredElement<HTMLSpanElement>("#current-year");
//Actualiza el año del pie de pagina automaticamente.
currentYear.textContent = String(new Date().getFullYear());

//Guarda el estado actual para evitar consultas simultaneas.
let currentState : AppState = "initial";

//Formatea los precios segun las convenciones numericas de Argentina.
const currencyFormatter = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});

//Actualiza el mensaje, los botones y los indicadores accesibles segun el estado.
function setState(state: AppState, message: string): void {
  currentState = state;
  statusMessage.textContent = message;

  const isLoading = state === "loading";
  
  consultButton.disabled = isLoading;
  retryButton.disabled = isLoading;
  resultsContainer.setAttribute("aria-busy", String(isLoading));
  recoveryActions.hidden = state !== "error";
}
//Comprueba en tiempo de ejecucion que la respuesta tenga precios validos.
function isCryptoPrices(value: unknown): value is CryptoPrices {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }
  const data = value as Record<string, unknown>;

  for (const id of ["bitcoin", "ethereum","solana"] as const) {
    if (!(id in data)) {
      continue;
    }

    const coin = data[id];

    if (
      typeof coin !== "object" ||
      coin === null ||
      !("usd" in coin) ||
      typeof coin.usd !== "number" ||
      !Number.isFinite(coin.usd) ||
      coin.usd < 0
    ) {
      return false;
    }
  }

  return true;

}
//Obtiene los precios de CoinGecko y valida la respuesta antes de usarla.

async function fetchPrices(): Promise<CryptoPrices> {
  const demoMode = new URLSearchParams(window.location.search).get("demo");

  //Estos modos permiten probar los casos sin resultados y de error desde la URL.
  if (demoMode === "empty") {
    return {};
  }

  if (demoMode === "error") {
    throw new Error("Error de prueba del modo de demostración");
  }
  const response = await fetch(API_URL, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error (`La API respondio con el estado HTTP ${response.status}`);
  }
  const data: unknown = await response.json();

  if (!isCryptoPrices(data)) {
    throw new Error("La respuesta de la API no tiene el formato esperado.");
  }

  return data;
}

// Crea y muestra una tarjeta por cada criptomoneda con un precio disponible.

function renderPrices(prices: CryptoPrices): void {
  resultsContainer.replaceChildren();

  //Conserva solo las monedas que tienen un precio numerico valido.
  const availableCoins = cryptocurrencies.filter((coin) => {
    const price = prices[coin.id]?.usd;

    return typeof price === "number" && Number.isFinite(price);
  });
  // Informa cuando la consulta fue correcta pero no hay precios para mostrar.
  if (availableCoins.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "empty-message";
    emptyMessage.textContent = 
      "La consulta finalizo correctamente, pero no se encontraron" +
      "cotizaciones para mostrar. Podés volver a intentarlo.";
      resultsContainer.append(emptyMessage);


    setState("empty", "Consulta finalizada sin resultados disponibles");
    return;
  }

  //Agrupa las tarjetas en memoria y las agrega al DOM todas juntas.
  const fragment = document.createDocumentFragment();
  for (const coin of availableCoins) {
    const price = prices[coin.id]?.usd;

    if (typeof price !== "number") {
      continue;
    }
    const card = document.createElement("article");
    card.className= "crypto-card";

    const header = document.createElement("div");
    header.className = "crypto-card-header";

    const symbol = document.createElement("span");
    symbol.className = "crypto-symbol"; 
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = coin.symbol;

    const nameContainer = document.createElement("div");

    const name = document.createElement("h3");
    name.className = "crypto-name";
    name.textContent = coin.name;

    const ticker = document.createElement("p");
    ticker.className = "crypto-ticker";
    ticker.textContent = coin.ticker;

    nameContainer.append(name, ticker);
    header.append(symbol,nameContainer);

    const priceLabel = document.createElement("p");
    priceLabel.className = "crypto-price-label";
    priceLabel.textContent = "Precio en dolares estadounidenses";

    const priceValue = document.createElement("p");
    priceValue.className = "crypto-price";
    priceValue.textContent = `US$ ${currencyFormatter.format(price)}`;

    card.append(header, priceLabel, priceValue);
    fragment.append(card);
  }
  resultsContainer.append(fragment);

  setState(
    "success",
    `Consulta completada. Se encontraron ${availableCoins.length}` +
    `${availableCoins.length === 1 ? "cotizaciones" : " cotizaciones"}. `
  );
}

//Controla el ciclo completo de una consulta y muestra un mensaje si falla.

async function handlePriceQuery(): Promise<void> {
  //Evita que se inicie otra consulta mientras la actual se sigue en curso.
  if(currentState === "loading") {
    return;
  }
  setState("loading", "Consultando los precios. Por favor espere");
  resultsContainer.replaceChildren();

  try {
    const prices = await fetchPrices();
    renderPrices(prices);
  } catch (error: unknown) {
    console.error("Error al consultar las cotizaciones:", error);
    
    setState(
      "error",
      "No pudimos obtener las cotizaciones. Revisá tu conexión" + 
      "a Internet e intentá nuevamente. El servicio también puede" + 
      "estar temporalmente limitado."
    );
  }
}
//Intercepta el envio del formulario para consultar los precios sin recargar la pagina.

form.addEventListener("submit", (event: SubmitEvent) => {
  event.preventDefault();
  void handlePriceQuery();
});

// Permite volver a consultar despues de un error.
retryButton.addEventListener("click", () => {
  void handlePriceQuery();
});















