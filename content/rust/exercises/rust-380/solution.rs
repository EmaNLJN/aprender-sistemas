fn anotar_paquetes(paquetes: &[&str]) -> Vec<String> {
    let mut cuaderno = vec![];
    paquetes.iter().for_each(|paquete| cuaderno.push(format!("pasó {paquete}")));
    cuaderno
}