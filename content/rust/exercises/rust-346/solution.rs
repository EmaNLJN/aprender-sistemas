fn total_de(cuenta: &str) -> i32 {
    let mut suma = 0;
    for parte in cuenta.split('+') {
        match parte.trim().parse::<i32>() {
            Ok(precio) => suma = suma + precio,
            Err(_) => return -1,
        }
    }
    suma
}