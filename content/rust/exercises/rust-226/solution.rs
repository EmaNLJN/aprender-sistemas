struct Heroe {
    vida: i32,
    monedas: i32,
}

fn golpear(heroe: &mut Heroe, fuerza: i32) {
    if fuerza >= heroe.vida {
        heroe.vida = 0;
        heroe.monedas = 0;
    } else {
        heroe.vida = heroe.vida - fuerza;
    }
}