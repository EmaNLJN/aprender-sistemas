fn el_mayor(inicio: *const i32, cuantos: usize) -> i32 {
    let mut mayor = unsafe { *inicio };
    for i in 1..cuantos {
        let numero = unsafe { *inicio.add(i) };
        if numero > mayor {
            mayor = numero;
        }
    }
    mayor
}