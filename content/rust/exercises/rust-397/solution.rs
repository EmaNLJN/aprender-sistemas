use std::sync::Mutex;
use std::thread;
use std::time::Duration;

fn comprar(quedan: &Mutex<i32>, pagar: impl Fn()) -> bool {
    let mut libres = quedan.lock().unwrap();
    if *libres > 0 {
        pagar();
        *libres = *libres - 1;
        return true;
    }
    false
}

// Ya está hecha: todas esas personas compran al mismo tiempo.
// Entrega cuántas pudieron, cuántas entradas quedan y cuántas pagaron.
fn estreno(entradas: i32, personas: i32) -> (usize, i32, i32) {
    let quedan = Mutex::new(entradas);
    let pagos = Mutex::new(0);
    // El banco tarda un poquito en contestar.
    let pagar = || {
        thread::sleep(Duration::from_millis(5));
        let mut cuantos = pagos.lock().unwrap();
        *cuantos = *cuantos + 1;
    };
    let pudieron = thread::scope(|sala| {
        let mut manijas = vec![];
        for _ in 0..personas {
            manijas.push(sala.spawn(|| comprar(&quedan, &pagar)));
        }
        manijas.into_iter().map(|manija| manija.join().unwrap()).filter(|pudo| *pudo).count()
    });
    (pudieron, quedan.into_inner().unwrap(), pagos.into_inner().unwrap())
}