
let coins = Number(localStorage.getItem("coins")) || 0;
let power = Number(localStorage.getItem("power")) || 1;
let auto = Number(localStorage.getItem("auto")) || 0;

let clickPrice = Number(localStorage.getItem("clickPrice")) || 25;
let autoPrice = Number(localStorage.getItem("autoPrice")) || 100;

const hamster = document.getElementById("hamster");

function update() {
    document.getElementById("coins").textContent = coins;
    document.getElementById("power").textContent = power;
    document.getElementById("auto").textContent = auto;

    document.getElementById("clickPrice").textContent = clickPrice;
    document.getElementById("autoPrice").textContent = autoPrice;

    localStorage.setItem("coins", coins);
    localStorage.setItem("power", power);
    localStorage.setItem("auto", auto);
    localStorage.setItem("clickPrice", clickPrice);
    localStorage.setItem("autoPrice", autoPrice);
}

hamster.addEventListener("click", () => {
    coins += power;
    hamster.style.transform = "scale(.9)";

    setTimeout(() => {
        hamster.style.transform = "scale(1)";
    }, 100);

    update();
});

document.getElementById("buyClick").addEventListener("click", () => {
    if (coins >= clickPrice) {
        coins -= clickPrice;
        power++;
        clickPrice = Math.floor(clickPrice * 1.7);
        update();
    }
});

document.getElementById("buyAuto").addEventListener("click", () => {
    if (coins >= autoPrice) {
        coins -= autoPrice;
        auto++;
        autoPrice = Math.floor(autoPrice * 1.8);
        update();
    }
});

setInterval(() => {
    coins += auto;
    update();
}, 1000);

update();
