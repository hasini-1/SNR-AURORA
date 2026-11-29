import { expect, test } from "@playwright/test";
test("homepage, responsive catalogue, room photos and booking steps",async ({page,browser},info)=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Experience Comfort & Elegance in Guntur"})).toBeVisible();
  const hero=page.locator(".hero");
  await expect(hero.getByRole("button",{name:/previous|next/i})).toHaveCount(0);
  await expect(hero.locator(".dot").first()).toHaveAttribute("aria-pressed","true");
  await hero.locator(".dot").last().click();
  await expect(hero.locator(".dot").last()).toHaveAttribute("aria-pressed","true");
  if(info.project.name!=="desktop"){
    await page.getByRole("button",{name:"Open menu"}).click();
    await expect(page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Book Now"})).toBeVisible();
    await page.getByRole("button",{name:"Close menu"}).click();
  }
  await page.getByRole("link",{name:"Explore Rooms"}).click();
  await expect(page.locator(".room-grid article")).toHaveCount(5);
  for(const [name,rate] of Object.entries({"Standard":"2,499","Executive":"2,999","Executive 4X":"3,999","Suite":"4,999","Suite Superior":"6,999"})){
    const card=page.locator(".room-grid article").filter({has:page.getByRole("heading",{name,exact:true})});
    await expect(card.getByText(rate,{exact:false})).toBeVisible();
    await expect(card.locator(".photo-slide").first()).toBeAttached();
  }
  const columns=await page.locator(".room-grid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(columns).toBe({mobile:1,tablet:2,desktop:3}[info.project.name]);
  await page.getByRole("link",{name:"View details for Executive",exact:true}).click();
  const slideshow=page.getByRole("region",{name:"Room photo slideshow"});
  await expect(slideshow.getByRole("button",{name:/previous|next/i})).toHaveCount(0);
  await expect(slideshow.getByRole("button",{name:"Pause slideshow"})).toBeVisible();
  await slideshow.locator(".dot").last().click();
  await expect(slideshow.locator(".dot").last()).toHaveAttribute("aria-pressed","true");
  if(info.project.name==="mobile"){
    const surface=slideshow.locator(".room-photo");
    await surface.scrollIntoViewIfNeeded();
    const box=await surface.boundingBox();
    expect(box).not.toBeNull();
    const x=Math.round(box!.x+box!.width*.75),y=Math.round(box!.y+box!.height/2);
    const touch=await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-110,y}]});
    await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await expect(slideshow.locator(".dot").first()).toHaveAttribute("aria-pressed","true");
    await touch.detach();
  }
  await page.getByRole("button",{name:"Open full-screen photo"}).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.locator("main").getByRole("link",{name:"Book Now"}).click();
  await expect(page.getByLabel("Number of rooms for executive")).toHaveValue("1");
  await page.getByLabel("Room category").selectOption("executive");
  await page.getByRole("button",{name:"Add room"}).click();
  await expect(page.getByLabel("Number of rooms for executive")).toHaveValue("2");
  await page.getByLabel("Room category").selectOption("standard");
  await page.getByRole("button",{name:"Add room"}).click();
  await expect(page.getByLabel("Number of rooms for standard")).toHaveValue("1");
  await page.getByLabel("Check-in",{exact:true}).fill("2099-01-01");
  await page.getByLabel("Check-out",{exact:true}).fill("2099-01-03");
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await page.getByLabel("Full name").fill("Test Guest");
  await page.getByLabel("Email",{exact:true}).fill("guest@example.test");
  await page.getByLabel("Mobile number").fill("9876543210");
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await expect(page.getByText("₹16,994").first()).toBeVisible();
  await page.getByRole("button",{name:"Back",exact:true}).click();
  await expect(page.getByLabel("Full name")).toHaveValue("Test Guest");
  expect(await page.locator("body").evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  const summary=page.getByRole("complementary",{name:"Stay summary"});
  await summary.getByRole("textbox",{name:"Coupon code",exact:true}).fill("invalid-code");
  await summary.getByRole("button",{name:"Apply",exact:true}).click();
  await expect(summary.getByRole("alert")).toHaveText("This coupon code is invalid.");
  await summary.getByRole("textbox",{name:"Coupon code",exact:true}).fill("browser10");
  await summary.getByRole("button",{name:"Apply",exact:true}).click();
  await expect(summary.getByRole("status")).toContainText("BROWSER10 applied");
  await expect(summary.locator(".total")).toContainText("15,294.60");
  await summary.getByRole("button",{name:"Remove coupon"}).click();
  await expect(summary.locator(".total")).toContainText("16,994");
  await summary.getByRole("textbox",{name:"Coupon code",exact:true}).fill("BROWSER10");
  await summary.getByRole("button",{name:"Apply",exact:true}).click();
  await expect(summary.locator(".total")).toContainText("15,294.60");
  await page.getByRole("button",{name:"Continue to Submit"}).click();
  await page.getByRole("button",{name:"Submit Booking Request"}).click();
  await expect(page.getByRole("heading",{name:"Booking request received"})).toBeVisible();
  await expect(page.getByText("Test Guest",{exact:true})).toBeVisible();
  const confirmation=page.getByRole("article").filter({has:page.getByRole("heading",{name:"Booking request received"})});
  await expect(confirmation.getByText("BROWSER10",{exact:true})).toBeVisible();
  await expect(confirmation.getByText("₹15,294.60",{exact:true})).toBeVisible();
  const canvasCalls=await page.evaluateHandle(()=>{
    const calls:string[]=[];
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
      calls.push(text);
      fill.call(this,text,x,y,maxWidth);
    };
    return calls;
  });
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download Booking Summary as PDF"}).click();
  expect((await download).suggestedFilename()).toMatch(/^SNR-\d{4}-\d{6,}\.pdf$/);
  expect(await canvasCalls.jsonValue()).toEqual(expect.arrayContaining(["Applied coupon","BROWSER10","Coupon discount","-₹1,699.40","Final payable amount","₹15,294.60"]));
  const unauthorized=await browser.newPage();
  await unauthorized.goto(page.url());
  await expect(unauthorized.getByRole("heading",{name:"Page unavailable"})).toBeVisible();
  await unauthorized.close();
});
test("booking reference alone returns a private-page not found response",async ({page})=>{
  await page.goto("/booking/confirmation/SNR-2026-000001");
  await expect(page.getByRole("heading",{name:"Page unavailable"})).toBeVisible();
});

test("visible slides rotate automatically and reduced motion freezes them",async ({page},info)=>{
  test.skip(info.project.name!=="desktop","Timing behavior is viewport-independent.");
  await page.goto("/");
  const hero=page.getByRole("region",{name:"Hotel exterior slideshow"});
  await expect(hero.locator(".dot").nth(1)).toHaveAttribute("aria-pressed","true",{timeout:8000});
  await page.getByRole("link",{name:"Explore Rooms"}).click();
  const card=page.getByRole("group",{name:"Standard room photos"});
  await expect(card.locator(".photo-slide").nth(1)).toHaveClass(/current/,{timeout:8000});
  await page.getByRole("link",{name:"View details for Executive",exact:true}).click();
  const slideshow=page.getByRole("region",{name:"Room photo slideshow"});
  await page.mouse.move(1,1);
  await expect(slideshow.locator(".dot").nth(1)).toHaveAttribute("aria-pressed","true",{timeout:8000});
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(slideshow.getByRole("button",{name:"Pause slideshow"})).toHaveCount(0);
  await expect(slideshow.locator(".dot").nth(1)).toHaveAttribute("aria-pressed","true");
});
