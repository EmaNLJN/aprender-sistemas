fn rebajar(precios: &mut [i32]) {
    for i in 0..precios.len() {
        precios[i] = precios[i] - 10;
    }
}