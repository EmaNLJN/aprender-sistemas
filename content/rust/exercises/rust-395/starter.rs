use std::thread;

fn resumen(ventas: Vec<i32>) -> String {
    let ayudante = thread::spawn(move || ventas.iter().sum::<i32>());
    let cuantas = ventas.len();
    format!("{cuantas} ventas, {} en total", ayudante.join().unwrap())
}