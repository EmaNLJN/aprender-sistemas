fn boletos(viajes: i32) -> i32 {
    let mut total = 0;
    for viaje in 0..viajes {
        total = total + 100;
    }
    total
}