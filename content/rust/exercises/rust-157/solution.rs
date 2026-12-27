fn boletos(viajes: i32) -> i32 {
    let mut total = 0;
    for viaje in 0..viajes {
        if viaje < 5 {
            total = total + 100;
        } else {
            total = total + 80;
        }
    }
    total
}