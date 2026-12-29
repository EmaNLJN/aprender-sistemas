fn cuantos_vienen(lista: &str) -> i32 {
    let mut cuantos = 0;
    for nombre in lista.split(',') {
        if !nombre.trim().is_empty() {
            cuantos = cuantos + 1;
        }
    }
    cuantos
}